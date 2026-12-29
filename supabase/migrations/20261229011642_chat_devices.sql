-- Keep every original profile key and ciphertext. Only public device keys leave the browser.
-- Only accounts that predate device registration can have a recovery phrase.
alter table bidly.members add column legacy_chat boolean not null default true;
alter table bidly.members alter column legacy_chat set default false;
create table bidly.chat_devices (
 member bigint not null references bidly.members(id),
 pub text not null check(pub ~ '^[A-Za-z0-9+/]{43}=$'),
 touched timestamptz not null default clock_timestamp(),
 primary key(member,pub)
);
alter table bidly.chat_devices enable row level security;
revoke all on bidly.chat_devices from public,anon,authenticated,bidly_runtime;

create function bidly.register_device(p_pub text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare owner_id bigint:=bidly.actor(null);
begin
 if owner_id is null then return '{"error":"Sign in to continue.","status":401}';end if;
 if p_pub is null or p_pub !~ '^[A-Za-z0-9+/]{43}=$' then return '{"error":"Invalid request.","status":400}';end if;
 perform pg_advisory_xact_lock(owner_id);
 insert into bidly.chat_devices(member,pub) values(owner_id,p_pub)
 on conflict(member,pub) do update set touched=clock_timestamp();
 -- Bound delivery fanout. A returning browser registers its public key again.
 delete from bidly.chat_devices where member=owner_id and pub in
  (select pub from bidly.chat_devices where member=owner_id order by touched desc,pub offset 6);
 return jsonb_build_object('me',owner_id);
end $$;

create function bidly.device_feed(p_lot uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare f jsonb:=bidly.authed_feed(p_lot); keys jsonb;
begin
 if jsonb_typeof(f->'detail') is distinct from 'object' then return f;end if;
 -- The original feed already limits contacts to this user's auction conversations.
 select jsonb_object_agg(member::text,pubs) into keys from (
  select member,jsonb_agg(pub order by pub) pubs from bidly.chat_devices where member in
  (select (c->>'id')::bigint from jsonb_array_elements(f#>'{detail,contacts}') c
    union select (f->>'me')::bigint) group by member
 ) visible;
 f:=jsonb_set(f,'{detail,legacy}',to_jsonb(exists(select from bidly.members where id=(f->>'me')::bigint and legacy_chat)));
 return jsonb_set(f,'{detail,devices}',coalesce(keys,'{}'::jsonb));
end $$;

-- Legacy messages remain readable. v2 has a sender key, nonce, authenticated
-- ciphertext and a bounded set of fixed-size sealed message keys.
alter table bidly.messages drop constraint messages_body_check,
 add constraint messages_body_check check(
 (length(body)<=6400 and body ~ '^v1\.[A-Za-z0-9+/]{32}\.[A-Za-z0-9+/]{60,}={0,2}$') or
 (length(body) between 480 and 12288 and body ~ '^v2\.[A-Za-z0-9+/]{43}=\.[A-Za-z0-9+/]{32}\.[A-Za-z0-9+/]{100,}={0,2}(\.[A-Za-z0-9+/]{139}=){2,16}$')
 );

create function bidly.device_write(p_lot uuid,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u bigint:=bidly.actor(null); body text:=p_payload->>'body';
begin
 if p_payload->>'action'='message' and left(body,3)='v2.' then
  if u is null then return '{"error":"Sign in to continue.","status":401}';end if;
  if p_lot is null or coalesce(p_payload->>'peer','') !~ '^[1-9][0-9]{0,15}$' or
    length(body) not between 480 and 12288 or body !~ '^v2\.[A-Za-z0-9+/]{43}=\.[A-Za-z0-9+/]{32}\.[A-Za-z0-9+/]{100,}={0,2}(\.[A-Za-z0-9+/]{139}=){2,16}$' or
    not exists(select from bidly.chat_devices d where d.member=u and d.pub=split_part(body,'.',2))
  then return '{"error":"Invalid request.","status":400}';end if;
  -- The original writer enforces membership, seller/winner rules, rate limits and blocks.
  return bidly.bidly_write(null,u,p_lot,p_payload);
 end if;
 return bidly.authed_write(p_lot,p_payload);
end $$;

create function public.bidly_device(p_pub text) returns jsonb language sql security invoker
 set search_path='' as $$select bidly.register_device(p_pub)$$;
create or replace function public.bidly_feed(p_lot uuid default null) returns jsonb language sql security invoker
 set search_path='' as $$select bidly.device_feed(p_lot)$$;
create or replace function public.bidly_write(p_lot uuid,p_payload jsonb) returns jsonb language sql security invoker
 set search_path='' as $$select bidly.device_write(p_lot,p_payload)$$;
revoke all on function bidly.register_device(text),bidly.device_feed(uuid),bidly.device_write(uuid,jsonb),
 public.bidly_device(text),public.bidly_feed(uuid),public.bidly_write(uuid,jsonb) from public,anon,authenticated;
grant execute on function bidly.register_device(text),bidly.device_feed(uuid),bidly.device_write(uuid,jsonb),
 public.bidly_device(text),public.bidly_feed(uuid),public.bidly_write(uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
