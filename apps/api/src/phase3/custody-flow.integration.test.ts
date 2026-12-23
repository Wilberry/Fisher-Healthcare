import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccessService } from '../access.service';
import { Phase3DispatchService } from './dispatch.service';
import { Phase3CustodyService } from './custody.service';
import { Phase3LabelService } from './label-check.controller';
import { Phase3FieldAssignmentsService } from './field-assignments.controller';
import { Phase3AssignmentEventsService } from './assignment-events.controller';
import { Phase3HandoffService } from './handoffs.controller';
import { Phase3IncidentsService } from './incidents.controller';
import { Phase3ManifestService } from './manifests.controller';

const previousPhase3Mode = process.env.FISHER_PHASE3_OPERATION_MODE;
const suite = process.env.FISHER_DISPOSABLE_DB_ACK === 'disposable-test-only' && process.env.DATABASE_URL
  ? describe : describe.skip;
suite.sequential('Phase 3 full custody workflow (disposable PostgreSQL only)', () => {
  let pool: Pool, access: AccessService, dispatch: Phase3DispatchService;
  let custody: Phase3CustodyService, handoffs: Phase3HandoffService;
  let labels: Phase3LabelService;
  let assignmentEvents: Phase3AssignmentEventsService;
  let incidents: Phase3IncidentsService, manifests: Phase3ManifestService;
  const ids = {
    owner: randomUUID(), collector: randomUUID(), courier: randomUUID(),
    outsider: randomUUID(), dispatcher: randomUUID(), labWorker: randomUUID(),
    patient: randomUUID(), lab: randomUUID(), order: randomUUID(), competingOrder: randomUUID(),
    zone: randomUUID(), slot: randomUUID(),
    shift: randomUUID(), courierShift: randomUUID(), specimenA: randomUUID(), specimenB: randomUUID(),
    collectorStaff: randomUUID(), courierStaff: randomUUID(), outsiderStaff: randomUUID(),
    dispatcherStaff: randomUUID(), labStaff: randomUUID()
  };
  const subs = {
    collector: 'synthetic-collector-' + randomUUID(),
    courier: 'synthetic-courier-' + randomUUID(),
    outsider: 'synthetic-courier-outsider-' + randomUUID(),
    dispatcher: 'synthetic-dispatcher-' + randomUUID(),
    labWorker: 'synthetic-lab-worker-' + randomUUID()
  };
  const identity = (subject: string, mfa = true) => ({
    subject, issuer: 'https://identity.fisher.test',
    authenticationMethods: mfa ? ['mfa'] : []
  });
  let assignmentId: string, offerId: string, manifestId: string;
  const receiptKey = randomUUID();
  const collectionReceipts = new Map<string,{labelKey:string;barcode:string;collectionEvent:string}>();

  beforeAll(async () => {
    process.env.FISHER_PHASE3_OPERATION_MODE = 'synthetic-only';
    if (!process.env.DATABASE_URL || process.env.FISHER_DISPOSABLE_DB_ACK !== 'disposable-test-only') {
      throw new Error('Disposable synthetic PostgreSQL acknowledgment required');
    }
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
    const identityCheck = await pool.query<{ name: string }>('SELECT current_database() AS name');
    if (identityCheck.rows[0]?.name !== 'fisher_test')
      throw new Error('Refusing Phase 3 integration test outside fisher_test');
    const registry = await pool.query<{ table: string | null }>(
      "SELECT to_regclass('public.phase3_handoff_specimens')::text AS table");
    if (!registry.rows[0]?.table) throw new Error('Phase 3 0017-0020 migrations must be applied');
    const phase2 = await pool.query<{ name: string | null }>(
      "SELECT to_regclass('public.collection_slots')::text AS name");
    if (!phase2.rows[0]?.name)
      throw new Error('Merged Phase 2 migrations through 0016 are required before Phase 3 tests');
    const { owner,collector,courier,outsider,dispatcher,labWorker,patient,lab,order,
      shift,specimenA,specimenB,collectorStaff,courierStaff,outsiderStaff,dispatcherStaff,labStaff } = ids;
    await pool.query(
      'INSERT INTO users(id,identity_subject) VALUES ' +
      '($1,$2),($3,$4),($5,$6),($7,$8),($9,$10),($11,$12)',
      [owner,'synthetic-owner-' + randomUUID(),collector,subs.collector,
        courier,subs.courier,outsider,subs.outsider,
        dispatcher,subs.dispatcher,labWorker,subs.labWorker]);
    await pool.query('INSERT INTO patients(id,display_name) VALUES($1,$2)', [patient,'Synthetic Handoff Patient']);
    await pool.query('INSERT INTO laboratories(id,name,active) VALUES($1,$2,true)', [lab,'Synthetic Lab']);
    await pool.query(
      'INSERT INTO staff(id,user_id,role,active) VALUES ' +
      "($1,$2,'phlebotomist',true),($3,$4,'courier',true),($5,$6,'courier',true)," +
      "($7,$8,'dispatcher',true),($9,$10,'lab_coordinator',true)",
      [collectorStaff,collector,courierStaff,courier,outsiderStaff,outsider,
        dispatcherStaff,dispatcher,labStaff,labWorker]);
    const now = Date.now();
    await pool.query(
      'INSERT INTO phase3_staff_shifts(id,staff_id,zone_code,starts_at,ends_at) ' +
      'VALUES($1,$2,$3,$4,$5)',
      [shift,collectorStaff,'synthetic-lagos-zone',
        new Date(now + 60 * 60_000),new Date(now + 6 * 60 * 60_000)]);
    await pool.query(
      'INSERT INTO phase3_staff_shifts(id,staff_id,zone_code,starts_at,ends_at) ' +
      'VALUES($1,$2,$3,$4,$5)',
      [ids.courierShift,courierStaff,'synthetic-lagos-zone',
        new Date(now + 60 * 60_000),new Date(now + 6 * 60 * 60_000)]);
    await pool.query(
      'INSERT INTO service_zones(id,code,name,active,regular_fee_kobo,premium_fee_kobo) ' +
      'VALUES($1,$2,$3,true,0,0)',
      [ids.zone,'synthetic-lagos-zone','Synthetic Dispatch Zone']);
    await pool.query(
      'INSERT INTO collection_slots(id,zone_id,lab_id,tier,starts_at,ends_at,cutoff_at,capacity,active) ' +
      "VALUES($1,$2,$3,'regular',$4,$5,$6,2,true)",
      [ids.slot,ids.zone,lab,
        new Date(now + 2 * 60 * 60_000),new Date(now + 3 * 60 * 60_000),
        new Date(now + 60 * 60_000)]);
    await pool.query(
      'INSERT INTO orders(id,patient_id,booked_by,lab_id,status,tier,total_kobo,' +
      'slot_id,collection_window_start,collection_window_end) ' +
      "VALUES($1,$2,$3,$4,'confirmed','regular',0,$5,$6,$7)," +
      "($8,$2,$3,$4,'confirmed','regular',0,$5,$6,$7)",
      [order,patient,owner,lab,ids.slot,
        new Date(now + 2 * 60 * 60_000),new Date(now + 3 * 60 * 60_000),
        ids.competingOrder]);
    // Phase 2 settlement is authoritative; 'confirmed' alone is not payment proof.
    await pool.query(
      "INSERT INTO payments(order_id,provider_reference,amount_kobo,status) " +
      "VALUES($1,$3,0,'paid'),($2,$4,0,'paid')",
      [order,ids.competingOrder,'syn-paid-'+randomUUID(),'syn-paid-'+randomUUID()]);
    await pool.query('INSERT INTO specimens(id,order_id,barcode) VALUES($1,$3,$4),($2,$3,$5)',
      [specimenA,specimenB,order,'syn-' + randomUUID(),'syn-' + randomUUID()]);
    access = new AccessService();
    dispatch = new Phase3DispatchService(access);
    custody = new Phase3CustodyService(access);
    labels = new Phase3LabelService(access);
    assignmentEvents = new Phase3AssignmentEventsService(access);
    handoffs = new Phase3HandoffService(access);
    incidents = new Phase3IncidentsService(access);
    await pool.query(
      'INSERT INTO phase3_lab_staff_access(lab_id,staff_id,granted_by,active) ' +
      'VALUES($1,$2,$3,true)',
      [lab,labStaff,dispatcher]);
    manifests = new Phase3ManifestService(access);
  });

  afterAll(async () => {
    if (previousPhase3Mode === undefined) delete process.env.FISHER_PHASE3_OPERATION_MODE;
    else process.env.FISHER_PHASE3_OPERATION_MODE = previousPhase3Mode;
    await Promise.all([dispatch?.onModuleDestroy(),custody?.onModuleDestroy(),
      labels?.onModuleDestroy(),
      handoffs?.onModuleDestroy(),incidents?.onModuleDestroy(),
      assignmentEvents?.onModuleDestroy(),
      manifests?.onModuleDestroy(),access?.onModuleDestroy()]);
    await pool?.end();
    // All synthetic fixture data intentionally remains in the disposable DB.
  });

  it('assigns only a confirmed order to the eligible on-shift collector', async () => {
    await expect(dispatch.assign(identity(subs.collector),ids.order,ids.collectorStaff,ids.shift))
      .rejects.toThrow();
    await pool.query("UPDATE payments SET status='pending' WHERE order_id=$1",[ids.order]);
    await expect(dispatch.assign(identity(subs.dispatcher),ids.order,ids.collectorStaff,ids.shift))
      .rejects.toThrow('Verified payment required before dispatch');
    const unpublished = await pool.query(
      'SELECT id FROM phase3_assignments WHERE order_id=$1',[ids.order]);
    expect(unpublished.rowCount).toBe(0);
    await pool.query("UPDATE payments SET status='paid' WHERE order_id=$1",[ids.order]);
    const assigned = await dispatch.assign(
      identity(subs.dispatcher),ids.order,ids.collectorStaff,ids.shift);
    assignmentId = assigned.data.id;
    expect(assigned.data.status).toBe('assigned');
    const arrivedKey = randomUUID();
    const arrived = await assignmentEvents.apply(identity(subs.collector),assignmentId,
      arrivedKey,{action:'arrive',expectedVersion:0});
    expect(arrived.data).toMatchObject({status:'arrived',version:1,replayed:false});
    expect((await assignmentEvents.apply(identity(subs.collector),assignmentId,
      arrivedKey,{action:'arrive',expectedVersion:0})).data.replayed).toBe(true);
    const collecting = await assignmentEvents.apply(identity(subs.collector),assignmentId,
      randomUUID(),{action:'start_collection',expectedVersion:1});
    expect(collecting.data).toMatchObject({status:'collecting',version:2});
    // Physical barcode must not be returned by assignment detail APIs.
    const assignments = new Phase3FieldAssignmentsService();
    try {
      const info = await assignments.list(subs.collector, assignmentId);
      expect(info.data.specimens).toHaveLength(2);
      expect(info.data.specimens.every((item: Record<string,unknown>) =>
        !Object.hasOwn(item,'barcode')&&item.label_verified===false)).toBe(true);
    } finally { await assignments.onModuleDestroy(); }
    await expect(dispatch.assign(identity(subs.dispatcher),ids.competingOrder,ids.collectorStaff,ids.shift))
      .rejects.toThrow('Staff shift not eligible');
  });

  it('requires current collector assignment and protects custody handoff commands', async () => {
    await expect(custody.apply(identity(subs.collector,false), ids.specimenA,
      { eventId: randomUUID(), action: 'collect', expectedVersion: 0 })).rejects.toThrow();
    await expect(custody.apply(identity(subs.courier), ids.specimenA,
      { eventId: randomUUID(), action: 'collect', expectedVersion: 0 })).rejects.toThrow();
    await expect(custody.apply(identity(subs.collector), ids.specimenA,
      { eventId: randomUUID(), action: 'dispatch', expectedVersion: 0,
        recipientId:ids.courier,recipientAcknowledged:true })).rejects.toThrow();
    for (const specimenId of [ids.specimenA,ids.specimenB]) {
      const barcodeQuery=await pool.query<{barcode:string}>(
        'SELECT barcode FROM specimens WHERE id=$1',[specimenId]);
      const barcode=barcodeQuery.rows[0]!.barcode;
      await expect(custody.apply(identity(subs.collector),specimenId,
        {eventId:randomUUID(),action:'collect',expectedVersion:0}))
        .rejects.toThrow('LABEL_CHECK_REQUIRED');
      await expect(labels.verify(identity(subs.collector),specimenId,{
        eventId:randomUUID(),observedBarcode:'WRONG-LABEL',expectedVersion:0
      })).rejects.toThrow('LABEL_MISMATCH');
      const labelKey=randomUUID();
      expect((await labels.verify(identity(subs.collector),specimenId,{
        eventId:labelKey,observedBarcode:barcode,expectedVersion:0
      })).data.replayed).toBe(false);
      expect((await labels.verify(identity(subs.collector),specimenId,{
        eventId:labelKey,observedBarcode:barcode,expectedVersion:0
      })).data.replayed).toBe(true);
      const current=new Phase3FieldAssignmentsService();
      try{
        const detail=await current.list(subs.collector,assignmentId);
        expect(detail.data.specimens.find((item:Record<string,unknown>)=>item.id===specimenId).label_verified).toBe(true);
        expect(detail.data.specimens.every((item:Record<string,unknown>)=>!Object.hasOwn(item,'barcode'))).toBe(true);
      }finally{await current.onModuleDestroy();}
      const collectionEvent=randomUUID();
      collectionReceipts.set(specimenId,{labelKey,barcode,collectionEvent});
      expect((await custody.apply(identity(subs.collector),specimenId,
        { eventId: collectionEvent, action: 'collect', expectedVersion: 0 })).data.state).toBe('collected');
      expect((await custody.apply(identity(subs.collector),specimenId,
        { eventId: randomUUID(), action: 'package', expectedVersion: 1 })).data.state).toBe('packaged');
    }
  });

  it('records a collector incident idempotently and blocks unresolved handoff', async () => {
    const key = randomUUID();
    const first = await incidents.report(identity(subs.collector),ids.specimenA,key,'broken_seal');
    expect(first.data.replayed).toBe(false);
    const second = await incidents.report(identity(subs.collector),ids.specimenA,key,'broken_seal');
    expect(second.data).toEqual({ ...first.data,replayed:true });
    const audit = await pool.query(
      "SELECT id FROM audit_events WHERE resource_type='incident' " +
      "AND resource_id=$1 AND action='phase3.incident.reported'",[first.data.id]);
    expect(audit.rowCount).toBe(1);
    await expect(incidents.report(identity(subs.collector),ids.specimenB,key,'broken_seal'))
      .rejects.toThrow('Incident event identity reused');
    await expect(handoffs.offer(identity(subs.collector),assignmentId,ids.courierStaff,randomUUID()))
      .rejects.toThrow('Open specimen incident blocks handoff');
    await incidents.resolve(identity(subs.dispatcher),first.data.id,'Reviewed synthetic seal integrity');
  });

  it('requires the designated courier to acknowledge the frozen specimen set', async () => {
    await expect(handoffs.offer(identity(subs.collector),assignmentId,ids.outsiderStaff,randomUUID()))
      .rejects.toThrow('Courier not available for this service zone or window');
    const key = randomUUID();
    const first = await handoffs.offer(identity(subs.collector),assignmentId,ids.courierStaff,key);
    offerId = first.data.id;
    expect(first.data.specimenCount).toBe(2);
    const replay = await handoffs.offer(identity(subs.collector),assignmentId,ids.courierStaff,key);
    expect(replay.data.replayed).toBe(true);
    const courierDetail=await handoffs.detailForCourier(identity(subs.courier),offerId);
    expect(courierDetail.data.specimens).toHaveLength(2);
    expect(courierDetail.data.specimens.every((entry:Record<string,unknown>)=>
      !Object.hasOwn(entry,'barcode')&&!Object.hasOwn(entry,'patient_id'))).toBe(true);
    await expect(handoffs.detailForCourier(identity(subs.outsider),offerId))
      .rejects.toThrow('Courier handoff access denied');
    await expect(handoffs.acknowledge(identity(subs.outsider),offerId,receiptKey)).rejects.toThrow();
    await expect(handoffs.acknowledge(identity(subs.courier,false),offerId,receiptKey)).rejects.toThrow();
    const accepted = await handoffs.acknowledge(identity(subs.courier),offerId,receiptKey);
    expect(accepted.data).toMatchObject({ status:'received',specimenCount:2,replayed:false });
    expect((await handoffs.acknowledge(identity(subs.courier),offerId,receiptKey)).data.replayed).toBe(true);
    expect((await handoffs.offer(identity(subs.collector),assignmentId,ids.courierStaff,key)).data.replayed)
      .toBe(true);
    await expect(handoffs.acknowledge(identity(subs.courier),offerId,randomUUID()))
      .rejects.toThrow('Handoff already finalized');
    const after = await pool.query<{ status:string; custody_version:number }>(
      'SELECT status,custody_version FROM specimens WHERE order_id=$1', [ids.order]);
    expect(after.rows).toHaveLength(2);
    expect(after.rows.every(x => x.status === 'in_transit' && x.custody_version === 3)).toBe(true);
    const previous = collectionReceipts.get(ids.specimenA)!;
    expect((await labels.verify(identity(subs.collector),ids.specimenA,{
      eventId:previous.labelKey,observedBarcode:previous.barcode,expectedVersion:0
    })).data.replayed).toBe(true);
    expect((await custody.apply(identity(subs.collector),ids.specimenA,{
      eventId:previous.collectionEvent,action:'collect',expectedVersion:0
    })).data).toMatchObject({state:'collected',version:1});
    await expect(custody.apply(identity(subs.collector),ids.specimenA,{
      eventId:randomUUID(),action:'collect',expectedVersion:0
    })).rejects.toThrow('Collection is no longer active');
  });

  it('allows scoped courier incidents, then reconciles lab receipt after resolution', async () => {
    const reported = await incidents.report(identity(subs.courier),ids.specimenB,
      randomUUID(),'transport_delay');
    await expect(manifests.prepare(identity(subs.dispatcher),ids.lab,
      [ids.specimenA,ids.specimenB])).rejects.toThrow('Manifest specimens not eligible');
    await incidents.resolve(identity(subs.dispatcher),reported.data.id,'Reviewed synthetic transport delay');
    const prepared = await manifests.prepare(identity(subs.dispatcher),ids.lab,[ids.specimenA,ids.specimenB]);
    manifestId = prepared.data.id;
    const accepted = await manifests.receive(identity(subs.labWorker),manifestId,randomUUID(),
      [ids.specimenA,ids.specimenB],[]);
    expect(accepted.data).toMatchObject({ status:'received',replayed:false });
    const after = await pool.query<{ status:string; custody_version:number }>(
      'SELECT status,custody_version FROM specimens WHERE order_id=$1', [ids.order]);
    expect(after.rows.every(x => x.status === 'lab_received' && x.custody_version === 4)).toBe(true);
  });

  it('allows exactly one overlapping assignment across competing requests', async () => {
    const workerUser = randomUUID();
    const workerStaff = randomUUID();
    const workerShift = randomUUID();
    const firstOrder = randomUUID();
    const secondOrder = randomUUID();
    const now = Date.now();
    await pool.query('INSERT INTO users(id,identity_subject) VALUES($1,$2)',
      [workerUser,'synthetic-concurrent-collector-' + randomUUID()]);
    await pool.query("INSERT INTO staff(id,user_id,role,active) VALUES($1,$2,'phlebotomist',true)",
      [workerStaff,workerUser]);
    await pool.query(
      'INSERT INTO phase3_staff_shifts(id,staff_id,zone_code,starts_at,ends_at) ' +
      'VALUES($1,$2,$3,$4,$5)',
      [workerShift,workerStaff,'synthetic-lagos-zone',
        new Date(now - 60 * 60_000),new Date(now + 24 * 60 * 60_000)]);
    // Both orders use the same valid Phase 2 slot and overlap.
    await pool.query(
      'INSERT INTO orders(id,patient_id,booked_by,lab_id,status,tier,total_kobo,' +
      'slot_id,collection_window_start,collection_window_end) ' +
      "SELECT x.id,$2,$3,$4,'confirmed','regular',0,$5,s.starts_at,s.ends_at " +
      'FROM unnest($1::uuid[]) AS x(id) CROSS JOIN collection_slots s WHERE s.id=$5',
      [[firstOrder,secondOrder],ids.patient,ids.owner,ids.lab,ids.slot]);
    await pool.query(
      "INSERT INTO payments(order_id,provider_reference,amount_kobo,status) " +
      "VALUES($1,$3,0,'paid'),($2,$4,0,'paid')",
      [firstOrder,secondOrder,'syn-concurrent-'+randomUUID(),'syn-concurrent-'+randomUUID()]);
    // Ordinary paid bookings have no seeded clinical records. Dispatch needs
    // explicitly supplied test kit labels before creating the assignment.
    await expect(dispatch.assign(identity(subs.dispatcher),firstOrder,workerStaff,workerShift))
      .rejects.toThrow('SPECIMEN_PLAN_REQUIRED');
    await expect(dispatch.assign(identity(subs.dispatcher),firstOrder,workerStaff,workerShift,['real-field-label']))
      .rejects.toThrow('Supply distinct synthetic specimen label IDs');
    await expect(dispatch.assign(identity(subs.dispatcher),firstOrder,workerStaff,workerShift,['syn-duplicate','syn-duplicate']))
      .rejects.toThrow('Supply distinct synthetic specimen label IDs');
    const already=(await pool.query('SELECT barcode FROM specimens WHERE id=$1',[ids.specimenA])).rows[0].barcode as string;
    await expect(dispatch.assign(identity(subs.dispatcher),firstOrder,workerStaff,workerShift,[already]))
      .rejects.toThrow('specimen label already exists');
    const labels=['syn-'+randomUUID(),'syn-'+randomUUID()];
    const outcomes = await Promise.allSettled([
      dispatch.assign(identity(subs.dispatcher),firstOrder,workerStaff,workerShift,[labels[0]!]),
      dispatch.assign(identity(subs.dispatcher),secondOrder,workerStaff,workerShift,[labels[1]!])
    ]);
    expect(outcomes.filter(outcome => outcome.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter(outcome => outcome.status === 'rejected')).toHaveLength(1);
    const saved = await pool.query<{ id: string }>(
      'SELECT id FROM phase3_assignments WHERE order_id=ANY($1::uuid[])',
      [[firstOrder,secondOrder]]);
    expect(saved.rowCount).toBe(1);
    const plan=await pool.query('SELECT order_id,barcode FROM specimens WHERE order_id=ANY($1::uuid[])',[[firstOrder,secondOrder]]);
    expect(plan.rowCount).toBe(1);
    expect(labels).toContain(plan.rows[0].barcode);
    const audit=await pool.query("SELECT 1 FROM audit_events WHERE action='phase3.specimens.planned' AND resource_id=ANY($1::uuid[])",[[firstOrder,secondOrder]]);
    expect(audit.rowCount).toBe(1);
  });
});
