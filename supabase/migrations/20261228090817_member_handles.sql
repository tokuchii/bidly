-- Verified members choose a single case-insensitive sign-in name. No email column is exposed.
create table bidly.handles (
 member bigint primary key references bidly.members(id),
 handle text unique not null check(handle ~ '^[a-z0-9_]{3,30}$'),
 ticket text unique not null check(ticket ~ '^[a-f0-9]{64}$'),
 sealed text not null check(length(sealed) between 100 and 1600 and sealed ~ '^[a-zA-Z0-9_-]+$')
);
alter table bidly.handles enable row level security;
revoke all on table bidly.handles from public,anon,authenticated,bidly_runtime;

-- The member is taken only from the verified JWT. Public key and handle enrollment are atomic.
create function bidly.join_member(p_handle text,p_ticket text,p_sealed text,p_pub text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me jsonb; owner_id bigint; existing text; uid uuid:=auth.uid();
begin
 if uid is null then return '{"error":"Sign in to continue.","status":401}';end if;
 if p_handle is null or p_handle !~ '^[a-z0-9_]{3,30}$' or p_ticket is null or p_ticket !~ '^[a-f0-9]{64}$' or p_sealed is null
   or length(p_sealed) not between 100 and 1600 or p_sealed !~ '^[a-zA-Z0-9_-]+$' then
    return '{"error":"Invalid request.","status":400}';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 me:=bidly.profile(p_pub);
 if me is null or me?'error' then return coalesce(me,'{"error":"Sign in to continue.","status":401}'::jsonb);end if;
 if p_pub is not null and me->>'pub' is distinct from p_pub then return '{"error":"Check your chat passphrase.","status":403}';end if;
 owner_id:=(me->>'id')::bigint;
 select handle into existing from bidly.handles where member=owner_id;
 if existing is not null and existing<>p_handle then return '{"error":"Username taken.","status":409}';end if;
 insert into bidly.handles(member,handle,ticket,sealed) values(owner_id,p_handle,p_ticket,p_sealed)
 on conflict(member) do update set ticket=excluded.ticket,sealed=excluded.sealed;
 return me||jsonb_build_object('username',p_handle);
exception when unique_violation then return '{"error":"Username taken.","status":409}';
end $$;

create function bidly.my_account() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('id',m.id,'pub',m.pub,'username',h.handle)
 from bidly.members m left join bidly.handles h on h.member=m.id
 where m.id=bidly.actor(null)
$$;

-- Exact, server-derived opaque ticket only. The result is an authenticated ciphertext, never a plain address.
create function bidly.sealed_login(p_ticket text) returns text language sql security definer set search_path='' as $$
 select sealed from bidly.handles where ticket=p_ticket and p_ticket ~ '^[a-f0-9]{64}$'
$$;
create function public.bidly_join(p_handle text,p_ticket text,p_sealed text,p_pub text) returns jsonb
 language sql security invoker set search_path='' as $$select bidly.join_member(p_handle,p_ticket,p_sealed,p_pub)$$;
create function public.bidly_me() returns jsonb
 language sql security invoker set search_path='' as $$select bidly.my_account()$$;
create function public.bidly_sealed_login(p_ticket text) returns text
 language sql security invoker set search_path='' as $$select bidly.sealed_login(p_ticket)$$;

revoke all on function bidly.join_member(text,text,text,text),bidly.my_account(),bidly.sealed_login(text),
 public.bidly_join(text,text,text,text),public.bidly_me(),public.bidly_sealed_login(text) from public,anon,authenticated;
grant execute on function bidly.join_member(text,text,text,text),bidly.my_account(),public.bidly_join(text,text,text,text),public.bidly_me() to authenticated;
grant execute on function bidly.sealed_login(text),public.bidly_sealed_login(text) to anon,authenticated;
notify pgrst,'reload schema';
