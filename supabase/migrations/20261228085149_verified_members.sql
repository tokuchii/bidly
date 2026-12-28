-- Supabase Auth owns identity and email. Never match a member by editable profile data.
-- The application connects over HTTPS as the signed-in user. Direct table grants stay closed.
create table bidly.identities (
 account uuid primary key references auth.users(id),
 member bigint not null unique references bidly.members(id)
);
alter table bidly.identities enable row level security;
revoke all on table bidly.identities from public,anon,authenticated,bidly_runtime;

-- Complete transition from the pre-launch, unused local account mechanism.
revoke execute on all functions in schema bidly from bidly_runtime;
revoke usage on schema bidly from bidly_runtime;
create or replace function bidly.actor(p_sid text) returns bigint language sql stable security invoker set search_path='' as $$
 select i.member from bidly.identities i join auth.users u on u.id=i.account
 where i.account=(select auth.uid()) and u.email is not null and u.email_confirmed_at is not null
  and u.deleted_at is null and (u.banned_until is null or u.banned_until<now()) and not coalesce(u.is_anonymous,false)
$$;

-- Each verified user can initialize one immutable public chat key. Secrets never enter SQL.
create function bidly.profile(p_pub text) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); who bigint;
begin
 if uid is null or not exists(select 1 from auth.users u where u.id=uid and u.email is not null
  and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())
  and not coalesce(u.is_anonymous,false)) then
    return '{"error":"Sign in to continue.","status":401}';
 end if;
 if p_pub is not null then
   if p_pub !~ '^[A-Za-z0-9+/]{43}=$' then return '{"error":"Invalid request.","status":400}';end if;
   perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 end if;
 who:=bidly.actor(null);
 if who is null and p_pub is not null then
   insert into bidly.members(name,salt,hash,pub) values('u_'||left(replace(gen_random_uuid()::text,'-',''),24),'','',p_pub) returning id into who;
   insert into bidly.identities(account,member) values(uid,who);
 end if;
 return (select jsonb_build_object('id',id,'pub',pub) from bidly.members where id=who);
end $$;

create function bidly.authed_feed(p_lot uuid) returns jsonb language sql security definer set search_path='' as $$
 select bidly.bidly_feed(null,bidly.actor(null),p_lot)
$$;

-- A client can call an authenticated RPC directly. Validate the full listing at the database boundary.
create function bidly.authed_write(p_lot uuid,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me bigint:=bidly.actor(null); v jsonb:=p_payload; a text:=p_payload->>'action';
 img text; raw bytea; n int:=0; keys text[]:='{}'; total_bytes int:=0;
 bad constant jsonb:='{"error":"Invalid request.","status":400}';
begin
 if me is null then return '{"error":"Sign in to continue.","status":401}';end if;
 if p_lot is null or jsonb_typeof(v)<>'object' or a is null then return bad;end if;
 if a='create' then
  if not (v ?& array['title','category','condition','description','location','delivery','opening','step','duration','currency','images']) or
   jsonb_typeof(v->'images') is distinct from 'array' or jsonb_typeof(v->'title') is distinct from 'string' or
   jsonb_typeof(v->'description') is distinct from 'string' or jsonb_typeof(v->'location') is distinct from 'string' or
   length(trim(v->>'title')) not between 3 and 80 or length(trim(v->>'description')) not between 10 and 2000 or
   length(trim(v->>'location')) not between 2 and 80 or length(coalesce(v->>'shippingTerms',''))>500 or
   (v->>'delivery'='International shipping' and length(trim(coalesce(v->>'shippingTerms','')))<10) or
   coalesce(v->>'opening','') !~ '^[1-9][0-9]{0,8}$' or coalesce(v->>'step','') !~ '^[1-9][0-9]{0,8}$' or
   coalesce(v->>'duration','') not in ('5','30','60','180','360','720','1440','4320','10080') or
   coalesce(v->>'category','') not in ('Electronics','Fashion','Watches','Sneakers','Collectibles','Home & living','Other') or
   coalesce(v->>'condition','') not in ('New','Like new','Good','Fair','For parts') or
   coalesce(v->>'delivery','') not in ('Meetup or shipping','Meetup only','Shipping only','International shipping') or
   not (coalesce(v->>'currency','')=any(string_to_array('PHP USD EUR GBP JPY AUD CAD CNY SGD HKD AED ARS BDT BHD BND BRL CHF CLP COP CZK DKK DOP EGP GHS HUF IDR ILS INR ISK JOD KES KHR KRW KWD KZT LKR MAD MOP MXN MYR NGN NOK NPR NZD OMR PEN PKR PLN QAR RON SAR SEK THB TRY TWD UAH VND ZAR BOB CRC FJD GEL IQD JMD LAK MUR PYG RSD TND TZS UGX UYU UZS XAF XOF ZMW',' ')))
   then return bad; end if;
  if jsonb_array_length(v->'images') not between 1 and 4 then return bad; end if;
  for img in select jsonb_array_elements_text(v->'images') loop
   if img is null or length(img)>2400000 then return bad; end if;
   raw:=decode(img,'base64');
   total_bytes:=total_bytes+octet_length(raw);
   if octet_length(raw) not between 50 and 1800000 or total_bytes>4100000 or
     left(encode(substr(raw,1,3),'hex'),6)<>'ffd8ff' or encode(substr(raw,octet_length(raw)-1,2),'hex')<>'ffd9' then return bad; end if;
   keys:=array_append(keys,p_lot::text||'-'||n||'.jpg');n:=n+1;
  end loop;
  v:=jsonb_set(v,'{photos}',to_jsonb(keys));
 elsif a in ('message','mute','read') then
  if coalesce(v->>'peer','') !~ '^[1-9][0-9]{0,15}$' or
   (a='read' and coalesce(v->>'through','') !~ '^[1-9][0-9]{0,15}$') or
   (a='message' and (length(coalesce(v->>'body','')) not between 96 and 6400 or v->>'body' !~ '^v1\.[A-Za-z0-9+/]{32}\.[A-Za-z0-9+/]{60,}={0,2}$')) then return bad;end if;
 elsif a not in ('watch','bid','cancel','handover','share') then return bad;
 end if;
 return bidly.bidly_write(null,me,p_lot,v);
exception when invalid_text_representation or invalid_parameter_value or unique_violation then return bad;
end $$;

-- Guests can resolve one share code and its cover. No browsing or account lookup.
create function bidly.shared_card(p_code uuid) returns jsonb language sql security definer set search_path='' as $$
 select bidly.bidly_pass(null,p_code,bidly.actor(null))
$$;
create function bidly.read_image(p_code uuid,p_key text) returns text language sql security definer set search_path='' as $$
 select case when p_code is not null then bidly.bidly_photo(null,p_code,null)
   when bidly.actor(null) is not null then bidly.bidly_photo(null,null,p_key) end
$$;

-- Thin Data API entrypoints. All application tables and privileged functions stay outside the public schema.
create function public.bidly_profile(p_pub text default null) returns jsonb language sql security invoker set search_path='' as $$select bidly.profile(p_pub)$$;
create function public.bidly_feed(p_lot uuid default null) returns jsonb language sql security invoker set search_path='' as $$select bidly.authed_feed(p_lot)$$;
create function public.bidly_write(p_lot uuid,p_payload jsonb) returns jsonb language sql security invoker set search_path='' as $$select bidly.authed_write(p_lot,p_payload)$$;
create function public.bidly_pass(p_code uuid) returns jsonb language sql security invoker set search_path='' as $$select bidly.shared_card(p_code)$$;
create function public.bidly_photo(p_code uuid,p_key text) returns text language sql security invoker set search_path='' as $$select bidly.read_image(p_code,p_key)$$;

revoke all on all functions in schema bidly from public,anon,authenticated;
revoke all on all tables in schema bidly from public,anon,authenticated;
revoke all on function public.bidly_profile(text),public.bidly_feed(uuid),public.bidly_write(uuid,jsonb),public.bidly_pass(uuid),public.bidly_photo(uuid,text) from public,anon,authenticated;
grant usage on schema bidly to anon,authenticated;
grant execute on function bidly.profile(text),bidly.authed_feed(uuid),bidly.authed_write(uuid,jsonb),public.bidly_profile(text),public.bidly_feed(uuid),public.bidly_write(uuid,jsonb) to authenticated;
grant execute on function bidly.shared_card(uuid),bidly.read_image(uuid,text),public.bidly_pass(uuid),public.bidly_photo(uuid,text) to anon,authenticated;
notify pgrst,'reload schema';
