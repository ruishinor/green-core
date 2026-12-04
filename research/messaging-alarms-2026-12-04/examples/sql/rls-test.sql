-- rls-test.sql — negative and positive RLS checks for the proposed 007 migration.
-- Part A runs as gc_owner (fixtures + test helpers); Part B runs as gc_app (subject to RLS).
-- Every check prints PASS or aborts the run with FAIL (ON_ERROR_STOP).
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\pset format unaligned
\if :{?part_b}
\else
-- ===== Part A (gc_owner): synthetic fixtures — no real people =====
insert into workspaces (id, name, kind, created_by) values
  ('00000000-0000-4000-8000-0000000000a1', 'Synthetic street group', 'shared', 'anna'),
  ('00000000-0000-4000-8000-0000000000b2', 'Other group', 'shared', 'eve');
insert into memberships (workspace_id, user_id, role, added_by) values
  ('00000000-0000-4000-8000-0000000000a1', 'anna', 'owner', 'anna'),
  ('00000000-0000-4000-8000-0000000000a1', 'bjorn', 'member', 'anna'),
  ('00000000-0000-4000-8000-0000000000a1', 'cato', 'member', 'anna'),
  ('00000000-0000-4000-8000-0000000000a1', 'dina', 'viewer', 'anna'),
  ('00000000-0000-4000-8000-0000000000b2', 'eve', 'owner', 'eve');

create function t_ok(label text, uid text, stmt text) returns void language plpgsql as $$
begin
  perform set_config('app.user_id', coalesce(uid, ''), true);
  execute stmt;
  raise notice 'PASS  %', label;
end $$;
create function t_fail(label text, uid text, stmt text, expected text) returns void language plpgsql as $$
begin
  perform set_config('app.user_id', coalesce(uid, ''), true);
  begin
    execute stmt;
  exception when others then
    if sqlstate = expected then raise notice 'PASS  % (refused: %)', label, sqlerrm; return; end if;
    raise exception 'FAIL  %: expected SQLSTATE %, got % (%)', label, expected, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL  %: statement succeeded but should have been refused', label;
end $$;
create function t_count(label text, uid text, stmt text, expected bigint) returns void language plpgsql as $$
declare n bigint;
begin
  perform set_config('app.user_id', coalesce(uid, ''), true);
  execute 'select count(*) from (' || stmt || ') q' into n;
  if n <> expected then raise exception 'FAIL  %: expected % rows, saw %', label, expected, n; end if;
  raise notice 'PASS  % (% rows)', label, n;
end $$;
grant execute on function t_ok(text,text,text), t_fail(text,text,text,text), t_count(text,text,text,bigint) to gc_app;
\endif

\if :{?part_b}
-- ===== Part B (gc_app): the application role, subject to RLS =====
\set W '''00000000-0000-4000-8000-0000000000a1'''
\set A1 '''10000000-0000-4000-8000-000000000001'''
-- 42501 = insufficient_privilege (RLS "new row violates row-level security policy" or missing grant)
-- 23514 = check_violation, 23505 = unique_violation, P0001 = raise_exception from triggers

select t_ok('anna (owner) sends an Exercise alert', 'anna',
  $q$ insert into group_alerts (workspace_id,id,op_id,payload_sha256,sender_id,status,event,level,headline,client_time,expires_at)
      values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','x','anna','Exercise','need_help','urgent','Trenger hjelp ved møtestedet',now(),now()+interval '2 hours');
      insert into group_alert_recipients values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001','bjorn'),
                                                ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001','dina') $q$);
select t_fail('anna cannot address a non-member (eve)', 'anna',
  $q$ insert into group_alert_recipients values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001','eve') $q$, '42501');
select t_fail('bjorn cannot add recipients to anna''s alert', 'bjorn',
  $q$ insert into group_alert_recipients values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001','cato') $q$, '42501');
select t_fail('bjorn cannot send an alert in anna''s name (spoofed sender)', 'bjorn',
  $q$ insert into group_alerts (workspace_id,id,op_id,payload_sha256,sender_id,status,event,level,headline,client_time,expires_at)
      values ('00000000-0000-4000-8000-0000000000a1',gen_random_uuid(),gen_random_uuid(),'x','anna','Actual','need_help','danger','Falsk',now(),now()+interval '1 hour') $q$, '42501');
select t_fail('dina (viewer) cannot send alerts', 'dina',
  $q$ insert into group_alerts (workspace_id,id,op_id,payload_sha256,sender_id,status,event,level,headline,client_time,expires_at)
      values ('00000000-0000-4000-8000-0000000000a1',gen_random_uuid(),gen_random_uuid(),'x','dina','Actual','other','info','Hei',now(),now()+interval '1 hour') $q$, '42501');
select t_fail('eve (other workspace) cannot send into this workspace', 'eve',
  $q$ insert into group_alerts (workspace_id,id,op_id,payload_sha256,sender_id,status,event,level,headline,client_time,expires_at)
      values ('00000000-0000-4000-8000-0000000000a1',gen_random_uuid(),gen_random_uuid(),'x','eve','Actual','other','info','Hei',now(),now()+interval '1 hour') $q$, '42501');

select t_count('anna (sender) sees the alert', 'anna', 'select 1 from group_alerts', 1);
select t_count('bjorn (addressed) sees the alert', 'bjorn', 'select 1 from group_alerts', 1);
select t_count('dina (addressed viewer) sees the alert', 'dina', 'select 1 from group_alerts', 1);
select t_count('cato (member, NOT addressed) sees nothing', 'cato', 'select 1 from group_alerts', 0);
select t_count('cato sees no recipient list either', 'cato', 'select 1 from group_alert_recipients', 0);
select t_count('eve (other workspace) sees nothing', 'eve', 'select 1 from group_alerts', 0);
select t_count('a query with no app.user_id sees nothing', null, 'select 1 from group_alerts', 0);

select t_ok('bjorn answers "Jeg tar den" (taking)', 'bjorn',
  $q$ insert into group_alert_responses (workspace_id,alert_id,op_id,payload_sha256,responder_id,response)
      values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','y','bjorn','taking') $q$);
select t_fail('a retried answer with the same op_id is not stored twice', 'bjorn',
  $q$ insert into group_alert_responses (workspace_id,alert_id,op_id,payload_sha256,responder_id,response)
      values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','y','bjorn','taking') $q$, '23505');
select t_ok('dina (viewer, addressed) may answer "Kan ikke" (cannot)', 'dina',
  $q$ insert into group_alert_responses (workspace_id,alert_id,op_id,payload_sha256,responder_id,response)
      values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001',gen_random_uuid(),'z','dina','cannot') $q$);
select t_fail('cato (not addressed) cannot answer', 'cato',
  $q$ insert into group_alert_responses (workspace_id,alert_id,op_id,payload_sha256,responder_id,response)
      values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001',gen_random_uuid(),'z','cato','taking') $q$, '42501');
select t_fail('dina cannot answer in bjorn''s name', 'dina',
  $q$ insert into group_alert_responses (workspace_id,alert_id,op_id,payload_sha256,responder_id,response)
      values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001',gen_random_uuid(),'z','bjorn','withdraw') $q$, '42501');
select t_count('anna sees both answers', 'anna', 'select 1 from group_alert_responses', 2);

select t_fail('bjorn (not sender, not coordinator) cannot cancel: RLS filters the row, so the update touches 0 rows', 'bjorn',
  $q$ do $d$ begin update group_alerts set state='cancelled' where id='10000000-0000-4000-8000-000000000001';
      if not found then raise exception 'no row' using errcode='42501'; end if; end $d$ $q$, '42501');
select t_fail('nobody can rewrite the headline (column grant)', 'anna',
  $q$ update group_alerts set headline='Endret' where id='10000000-0000-4000-8000-000000000001' $q$, '42501');
select t_ok('anna cancels her alert (msgType=Cancel)', 'anna',
  $q$ update group_alerts set state='cancelled' where id='10000000-0000-4000-8000-000000000001' $q$);
select t_fail('a cancelled alert cannot be reopened', 'anna',
  $q$ update group_alerts set state='resolved' where id='10000000-0000-4000-8000-000000000001' $q$, 'P0001');
select t_fail('no answers after cancel', 'bjorn',
  $q$ insert into group_alert_responses (workspace_id,alert_id,op_id,payload_sha256,responder_id,response)
      values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001',gen_random_uuid(),'z','bjorn','seen') $q$, '42501');
select t_fail('the app role cannot delete alerts (retention only)', 'anna',
  $q$ delete from group_alerts $q$, '42501');

select t_fail('expiry more than 24 h ahead is refused', 'anna',
  $q$ insert into group_alerts (workspace_id,id,op_id,payload_sha256,sender_id,status,event,level,headline,client_time,expires_at)
      values ('00000000-0000-4000-8000-0000000000a1',gen_random_uuid(),gen_random_uuid(),'x','anna','Actual','other','info','Lang',now(),now()+interval '25 hours') $q$, '23514');
select t_fail('links in the headline are refused', 'anna',
  $q$ insert into group_alerts (workspace_id,id,op_id,payload_sha256,sender_id,status,event,level,headline,client_time,expires_at)
      values ('00000000-0000-4000-8000-0000000000a1',gen_random_uuid(),gen_random_uuid(),'x','anna','Actual','other','info','Se https://evil.example',now(),now()+interval '1 hour') $q$, '23514');
select t_ok('anna sends 5 Actual alerts within 10 minutes (the Exercise one is counted separately)', 'anna',
  $q$ insert into group_alerts (workspace_id,id,op_id,payload_sha256,sender_id,status,event,level,headline,client_time,expires_at)
      select '00000000-0000-4000-8000-0000000000a1',gen_random_uuid(),gen_random_uuid(),'x','anna','Actual','status_check','info','Alle OK?',now(),now()+interval '1 hour'
      from generate_series(1,5) $q$);
select t_fail('the 6th Actual alert within 10 minutes hits the rate limit', 'anna',
  $q$ insert into group_alerts (workspace_id,id,op_id,payload_sha256,sender_id,status,event,level,headline,client_time,expires_at)
      values ('00000000-0000-4000-8000-0000000000a1',gen_random_uuid(),gen_random_uuid(),'x','anna','Actual','status_check','info','Igjen?',now(),now()+interval '1 hour') $q$, 'P0001');

select t_ok('bjorn checks in "Jeg er OK" for 12 hours', 'bjorn',
  $q$ insert into member_checkins (workspace_id,user_id,state,valid_until) values ('00000000-0000-4000-8000-0000000000a1','bjorn','ok',now()+interval '12 hours') $q$);
select t_fail('bjorn cannot check in for cato', 'bjorn',
  $q$ insert into member_checkins (workspace_id,user_id,state,valid_until) values ('00000000-0000-4000-8000-0000000000a1','cato','ok',now()+interval '1 hour') $q$, '42501');
select t_fail('a check-in cannot last more than 24 hours', 'cato',
  $q$ insert into member_checkins (workspace_id,user_id,state,valid_until) values ('00000000-0000-4000-8000-0000000000a1','cato','away',now()+interval '25 hours') $q$, '23514');
select t_count('cato (member) can see bjorn''s check-in', 'cato', 'select 1 from member_checkins', 1);
select t_count('eve (other workspace) cannot', 'eve', 'select 1 from member_checkins', 0);
\endif
