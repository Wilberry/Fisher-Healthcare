import {strict as assert} from 'node:assert';
import {createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {test} from 'node:test';

const require=createRequire(new URL('../packages/database/package.json',import.meta.url));
const {Pool}=require('pg');
const grantSql=readFileSync(new URL('./qa-identity-restore-grants.sql',import.meta.url),'utf8');
const ack=process.env.FISHER_QA_RESTORE_TEST_ACK==='disposable-restore-only';
const raw=process.env.FISHER_QA_RESTORE_TEST_DATABASE_URL;
const key=process.env.FISHER_QA_RESTORE_TEST_ROLE_KEY??'';
const rolePassword=role=>createHmac('sha256',key).update(role).digest('hex');
const roles=['fisher_qa_reader','fisher_qa_account','fisher_qa_identity','fisher_qa_session'];

async function replay(pool,acknowledged=true){
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  if(acknowledged)await client.query("SET LOCAL fisher.qa_restore_ack='reviewed-qa-restore'");
  await client.query(grantSql);
  await client.query('COMMIT');
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

test('reconstructed runtime privileges and fresh synthetic session lifecycle', {skip:!ack||!raw},async()=>{
 assert.ok(/^[0-9a-f]{64}$/.test(key),'ephemeral per-run role key required');
 const address=new URL(raw);
 assert.ok(['localhost','127.0.0.1'].includes(address.hostname));
 assert.equal(address.pathname,'/fisher_restore_test');
 const admin=new Pool({connectionString:address.toString(),max:1});
 const pools=[];
 try{
  assert.equal((await admin.query('SELECT current_database() AS db')).rows[0].db,'fisher_restore_test');
  assert.equal((await admin.query("SELECT count(*)::int AS n FROM pg_roles WHERE rolname=ANY($1)",[roles])).rows[0].n,0,'fresh disposable cluster only');
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM fisher_identity."user"')).rows[0].n,0,'fresh synthetic data only');
  for(const role of roles)await admin.query('CREATE ROLE '+role+" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '"+rolePassword(role)+"'");
  await assert.rejects(replay(admin,false),/acknowledged/);
  // An unsafe inherited privilege must fail closed, before any grants change.
  await admin.query('GRANT fisher_qa_reader TO fisher_qa_identity');
  await assert.rejects(replay(admin),/unprivileged/);
  await admin.query('REVOKE fisher_qa_reader FROM fisher_qa_identity');
  // Include a stale column ACL that the template must remove.
  await admin.query('GRANT USAGE ON SCHEMA fisher_identity TO fisher_qa_session');
  await admin.query('GRANT SELECT (token) ON fisher_identity."session" TO fisher_qa_session');
  await replay(admin);await replay(admin);
  const rolePool=role=>{const uri=new URL(address);uri.username=role;uri.password=rolePassword(role);const pool=new Pool({connectionString:uri.toString(),max:1});pools.push(pool);return pool;};
  const reader=rolePool('fisher_qa_reader'),account=rolePool('fisher_qa_account'),identity=rolePool('fisher_qa_identity'),session=rolePool('fisher_qa_session');
  assert.equal((await reader.query('SHOW default_transaction_read_only')).rows[0].default_transaction_read_only,'on');
  await reader.query('SELECT id FROM public.users LIMIT 1');
  await assert.rejects(reader.query('INSERT INTO public.users(identity_subject) VALUES($1)',['synthetic-blocked']),/read-only|permission denied/);
  await assert.rejects(reader.query('SELECT * FROM fisher_identity."user"'),/permission denied/);
  assert.equal((await session.query('SHOW default_transaction_read_only')).rows[0].default_transaction_read_only,'on');
  await assert.rejects(session.query('SELECT token FROM fisher_identity."session"'),/permission denied/);
  await assert.rejects(session.query('SELECT password FROM fisher_identity."account"'),/permission denied/);
  await assert.rejects(session.query('SELECT "privateKey" FROM fisher_identity.jwks'),/permission denied/);
  await assert.rejects(session.query('SELECT id FROM public.users'),/permission denied/);
  await assert.rejects(identity.query('SELECT id FROM public.users'),/permission denied/);
  await assert.rejects(identity.query('CREATE TABLE fisher_identity.synthetic_escape(id int)'),/permission denied/);
  await assert.rejects(account.query('SELECT id FROM public.staff'),/permission denied/);
  await assert.rejects(account.query('SELECT id FROM fisher_identity."user"'),/permission denied/);
  await assert.rejects(account.query('DELETE FROM public.users WHERE identity_subject=$1',['synthetic-blocked']),/permission denied/);
  const created=await account.query('INSERT INTO public.users(identity_subject,email) VALUES($1,$2) RETURNING id,email',['better-patient:synthetic-restore','restore@example.test']);
  assert.equal(created.rows[0].email,'restore@example.test');
  await account.query('UPDATE public.users SET email=$2,updated_at=now() WHERE identity_subject=$1',['better-patient:synthetic-restore','updated@example.test']);
  await identity.query('INSERT INTO fisher_identity."user"(id,name,email,"emailVerified") VALUES($1,$2,$3,true)',['synthetic-restore','Synthetic Restore','restore@example.test']);
  await identity.query('INSERT INTO fisher_identity."session"(id,"expiresAt",token,"updatedAt","userId") VALUES($1,now()+interval \'5 minutes\',$2,now(),$3)',['synthetic-session','synthetic-only-token','synthetic-restore']);
  assert.equal((await session.query('SELECT 1 FROM fisher_identity.active_patient_session WHERE session_id=$1 AND user_id=$2',['synthetic-session','synthetic-restore'])).rowCount,1);
  await identity.query('DELETE FROM fisher_identity."session" WHERE id=$1',['synthetic-session']);
  assert.equal((await session.query('SELECT 1 FROM fisher_identity.active_patient_session WHERE session_id=$1',['synthetic-session'])).rowCount,0);
 }finally{await Promise.all(pools.map(p=>p.end()));await admin.end();}
});
