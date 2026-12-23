import { BadRequestException, ConflictException, ForbiddenException, Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { Pool } from 'pg';
import { requirePhase3SyntheticMode } from './phase3-mode';
import { requireStaffMfa, type AuthenticatedIdentity } from '../identity';
import { AccessService } from '../access.service';
@Injectable()
export class Phase3DispatchService implements OnModuleDestroy {
  private readonly pool?: Pool;
  constructor(private readonly access: AccessService) {
    if (process.env.DATABASE_URL) this.pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
  }
  async onModuleDestroy() { await this.pool?.end(); }
  async queue(identity: AuthenticatedIdentity) {
    requirePhase3SyntheticMode();
    requireStaffMfa(identity);
    await this.access.requireStaffCapability(identity.subject, 'dispatch:manage');
    if (!this.pool) throw new ServiceUnavailableException('Data service unavailable');
    const result = await this.pool.query(
      'SELECT ord.id,ord.lab_id,ord.tier,ord.collection_window_start,ord.collection_window_end, ' +
      'zone.code AS zone_code, (SELECT count(*)::integer FROM specimens sp WHERE sp.order_id=ord.id AND sp.status=\'planned\') AS planned_specimen_count ' +
      'FROM orders ord JOIN collection_slots slot ON slot.id=ord.slot_id ' +
      'JOIN service_zones zone ON zone.id=slot.zone_id ' +
      'WHERE ord.status=$1 AND slot.active AND zone.active ' +
      "AND EXISTS (SELECT 1 FROM payments pay WHERE pay.order_id=ord.id " +
      "AND pay.status='paid' AND pay.amount_kobo=ord.total_kobo) " +
      'AND ord.collection_window_start IS NOT NULL ' +
      'AND ord.collection_window_end IS NOT NULL ' +
      "AND NOT EXISTS(SELECT 1 FROM phase3_assignments a WHERE a.order_id=ord.id " +
      "AND a.status IN ('assigned','arrived','collecting')) " +
      'ORDER BY ord.collection_window_start,ord.id LIMIT 100', ['confirmed']);
    return { data: result.rows };
  }
  async eligibleShifts(identity: AuthenticatedIdentity, orderId: string) {
    requirePhase3SyntheticMode();
    requireStaffMfa(identity);
    await this.access.requireStaffCapability(identity.subject, 'dispatch:manage');
    if (!this.pool) throw new ServiceUnavailableException('Data service unavailable');
    // Suggestions are not reservations. Assignment rechecks worker/shift capacity
    // after a current staff lock and order payment verification inside a transaction.
    const shifts = await this.pool.query(
      'SELECT sh.id,sh.staff_id,sh.zone_code,sh.starts_at,sh.ends_at, ' +
      "(SELECT count(*)::integer FROM specimens sp WHERE sp.order_id=ord.id AND sp.status='planned') AS planned_specimen_count " +
      'FROM orders ord ' +
      'JOIN collection_slots slot ON slot.id=ord.slot_id ' +
      'JOIN service_zones zone ON zone.id=slot.zone_id ' +
      'JOIN phase3_staff_shifts sh ON sh.zone_code=zone.code ' +
      'JOIN staff st ON st.id=sh.staff_id ' +
      "WHERE ord.id=$1 AND ord.status='confirmed' AND slot.active AND zone.active " +
      "AND st.active AND st.role='phlebotomist' AND sh.active " +
      "AND sh.starts_at<=ord.collection_window_start " +
      "AND sh.ends_at>=ord.collection_window_end " +
      "AND EXISTS (SELECT 1 FROM payments pay WHERE pay.order_id=ord.id " +
      "AND pay.status='paid' AND pay.amount_kobo=ord.total_kobo) " +
      "AND NOT EXISTS (SELECT 1 FROM phase3_assignments a " +
      "WHERE a.order_id=ord.id AND a.status IN ('assigned','arrived','collecting')) " +
      "AND NOT EXISTS (SELECT 1 FROM phase3_assignments other " +
      'JOIN orders ord2 ON ord2.id=other.order_id ' +
      "WHERE other.staff_id=st.id AND other.status IN ('assigned','arrived','collecting') " +
      "AND tstzrange(ord2.collection_window_start,ord2.collection_window_end,'[)') " +
      "&& tstzrange(ord.collection_window_start,ord.collection_window_end,'[)')) " +
      'ORDER BY sh.starts_at,sh.id LIMIT 100', [orderId]);
    return { data: shifts.rows };
  }

  async list(identity: AuthenticatedIdentity) {
    requirePhase3SyntheticMode();
    requireStaffMfa(identity);
    await this.access.requireStaffCapability(identity.subject, 'dispatch:manage');
    if (!this.pool) throw new ServiceUnavailableException('Data service unavailable');
    const result = await this.pool.query(
      'SELECT a.id,a.order_id,a.staff_id,a.status,a.created_at,ord.collection_window_start,' +
      'ord.collection_window_end FROM phase3_assignments a ' +
      'JOIN orders ord ON ord.id=a.order_id ORDER BY a.created_at DESC LIMIT 100');
    return { data: result.rows };
  }

  async assign(identity: AuthenticatedIdentity, orderId: string, staffId: string, shiftId: string, specimenLabels?: readonly string[]) {
    requirePhase3SyntheticMode();
    requireStaffMfa(identity);
    await this.access.requireStaffCapability(identity.subject, 'dispatch:manage');
    if (!this.pool) throw new ServiceUnavailableException('Data service unavailable');
    if (specimenLabels !== undefined && (!Array.isArray(specimenLabels) || specimenLabels.length < 1 ||
        specimenLabels.length > 30 || new Set(specimenLabels).size !== specimenLabels.length ||
        specimenLabels.some(label => typeof label !== 'string' || !/^syn-[A-Za-z0-9._-]{1,96}$/.test(label))))
      throw new BadRequestException('Supply distinct synthetic specimen label IDs');
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const order = await client.query<{ status: string }>(
        'SELECT status FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
      if (order.rows[0]?.status !== 'confirmed') throw new ConflictException('Order not eligible for dispatch');
      const settled = await client.query(
        "SELECT 1 FROM payments WHERE order_id=$1 AND status='paid' " +
        'AND amount_kobo=(SELECT total_kobo FROM orders WHERE id=$1) LIMIT 1', [orderId]);
      if (settled.rowCount !== 1)
        throw new ConflictException('Verified payment required before dispatch');
      // Serialize all claims for one worker first. This is a separate statement:
      // a waiting dispatcher obtains a NEW READ COMMITTED snapshot for capacity
      // after the preceding dispatcher commits, even across different shifts.
      const worker = await client.query(
        "SELECT id FROM staff WHERE id=$1 AND active AND role='phlebotomist' FOR UPDATE",
        [staffId]);
      if (worker.rowCount !== 1) throw new ForbiddenException('Collector unavailable');
      const eligible = await client.query(
        "SELECT 1 FROM phase3_staff_shifts sh " +
        "JOIN staff st ON st.id=sh.staff_id " +
        "JOIN orders ord ON ord.id=$2 " +
        "JOIN collection_slots slot ON slot.id=ord.slot_id " +
        "JOIN service_zones zone ON zone.id=slot.zone_id " +
        "WHERE sh.id=$1 AND sh.staff_id=$3 AND sh.active AND st.active " +
        "AND st.role='phlebotomist' AND zone.active AND slot.active " +
        "AND EXISTS (SELECT 1 FROM payments pay WHERE pay.order_id=ord.id " +
        "AND pay.status='paid' AND pay.amount_kobo=ord.total_kobo) " +
        "AND sh.zone_code=zone.code " +
        "AND ord.collection_window_start >= sh.starts_at " +
        "AND ord.collection_window_end <= sh.ends_at " +
        "AND NOT EXISTS (" +
        " SELECT 1 FROM phase3_assignments a2 " +
        " JOIN orders o2 ON o2.id=a2.order_id " +
        " WHERE a2.staff_id=sh.staff_id " +
        " AND a2.status IN ('assigned','arrived','collecting') " +
        " AND tstzrange(o2.collection_window_start,o2.collection_window_end,'[)') " +
        " && tstzrange(ord.collection_window_start,ord.collection_window_end,'[)')" +
        ") FOR UPDATE OF sh",
        [shiftId, orderId, staffId]);
      if (eligible.rowCount !== 1) throw new ForbiddenException('Staff shift not eligible');
      // The dispatcher records explicitly supplied, pre-approved synthetic kit
      // labels. Never infer clinical sample counts or specimen types from tests.
      // Order -> staff -> shift locks already serialize this assignment and plan.
      const plan = await client.query<{id:string;status:string}>(
        'SELECT id,status FROM specimens WHERE order_id=$1 FOR UPDATE',[orderId]);
      if(plan.rows.some(item=>item.status!=='planned'))
        throw new ConflictException('Existing specimen custody requires support review');
      if(plan.rows.length===0){
        if(!specimenLabels?.length)
          throw new ConflictException('SPECIMEN_PLAN_REQUIRED');
        await client.query(`INSERT INTO specimens(order_id,barcode)
          SELECT $1,label FROM unnest($2::text[]) AS label`,[orderId,specimenLabels]);
        const actor=await client.query<{id:string}>(
          'SELECT id FROM users WHERE identity_subject=$1',[identity.subject]);
        if(!actor.rows[0])throw new ForbiddenException('Staff access denied');
        await client.query(`INSERT INTO audit_events(actor_id,action,resource_type,resource_id,metadata)
          VALUES($1,'phase3.specimens.planned','order',$2,jsonb_build_object('count',$3::integer))`,
          [actor.rows[0].id,orderId,specimenLabels.length]);
      }else if(specimenLabels!==undefined){
        throw new ConflictException('SPECIMEN_PLAN_ALREADY_EXISTS');
      }
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO phase3_assignments(order_id,staff_id,shift_id)
         VALUES($1,$2,$3) RETURNING id`, [orderId, staffId, shiftId]);
      await client.query("UPDATE orders SET status='assigned',updated_at=now() WHERE id=$1", [orderId]);
      await client.query('COMMIT');
      return { data: { id: inserted.rows[0]!.id, orderId, staffId, status: 'assigned' } };
    } catch (error) {
      await client.query('ROLLBACK');
      if(error && typeof error==='object' && 'code' in error && error.code==='23505')
        throw new ConflictException('Assignment or specimen label already exists; review the queue');
      throw error;
    } finally { client.release(); }
  }
}
