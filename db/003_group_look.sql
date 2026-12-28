-- Each group gets a picture (one of the invitation scenes) so it's easy to tell apart.
alter table circles add column art text not null default 'bonfire';
-- What one person calls the group. Only they see it.
alter table members add column nickname text;

-- Existing groups: give each person's 2nd, 3rd... group a different picture.
update circles c set art = (array['bonfire','games','coffee','cookout','movie','dinner','fireworks','birthday'])[1 + (r.n - 1) % 8]
from (select circle_id, max(n)::int as n from (
  select circle_id, row_number() over (partition by user_id order by joined_at) as n from members) x group by circle_id) r
where r.circle_id = c.id;
