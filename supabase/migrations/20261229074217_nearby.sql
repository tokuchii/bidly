-- Only an approximate grid center is retained. No GPS fix, street, or buyer
-- location is stored. The public auction pass and guest grants are unchanged.
create table bidly.lot_areas (
 lot uuid primary key references bidly.lots(id) on delete cascade,
 lat numeric(5,2) not null check(lat between -85.05 and 85.05),
 lng numeric(5,2) not null check(lng between -180 and 180),
 city_only boolean not null
);
alter table bidly.lot_areas enable row level security;
revoke all on bidly.lot_areas from public,anon,authenticated,bidly_runtime;

create function bidly.area_write(p_lot uuid,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 a jsonb:=p_payload->'area'; result jsonb; who bigint;
begin
 if (p_payload->>'action') is distinct from 'create' or a is null or a='null'::jsonb then
  return bidly.device_write(p_lot,p_payload);
 end if;
 who:=bidly.actor(null);
 if who is null then return '{"error":"Sign in to continue.","status":401}';end if;
 if jsonb_typeof(a->'lat') is distinct from 'number' or jsonb_typeof(a->'lng') is distinct from 'number' or
    jsonb_typeof(a->'cityOnly') is distinct from 'boolean' or
    abs((a->>'lat')::numeric)>85.0511 or abs((a->>'lng')::numeric)>180 then
  return '{"error":"Invalid request.","status":400}';
 end if;
 result:=bidly.device_write(p_lot,p_payload-'area');
 if result->>'id'=p_lot::text then
  insert into bidly.lot_areas(lot,lat,lng,city_only)
  values(p_lot,round((a->>'lat')::numeric,2),round((a->>'lng')::numeric,2),(a->>'cityOnly')::boolean);
 end if;
 return result;
end $$;

-- bidly.personal is invoked only by the existing authenticated private feed.
create or replace function bidly.personal(l bidly.items,u bigint) returns jsonb
language sql stable set search_path='' as $$
 select to_jsonb(l)||jsonb_build_object(
  'myBid',(select max(amount) from bidly.bids where lot=l.id and bidder=u),
  'saved',(exists(select from bidly.saved where lot=l.id and member=u))::int,
  'lastMessage',(select max(sent) from bidly.messages where lot=l.id and recipient=u),
  'area',(select jsonb_build_object('lat',a.lat,'lng',a.lng,'cityOnly',a.city_only) from bidly.lot_areas a where a.lot=l.id))
$$;
create or replace function public.bidly_write(p_lot uuid,p_payload jsonb) returns jsonb language sql security invoker
 set search_path='' as $$select bidly.area_write(p_lot,p_payload)$$;
revoke all on function bidly.area_write(uuid,jsonb),public.bidly_write(uuid,jsonb) from public,anon,authenticated;
grant execute on function bidly.area_write(uuid,jsonb),public.bidly_write(uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
