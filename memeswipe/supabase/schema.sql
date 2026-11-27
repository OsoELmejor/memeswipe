create table profiles(id uuid primary key references auth.users on delete cascade, name text, avatar_url text, is_admin boolean not null default false, created_at timestamptz default now());
create table posts(id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, media_url text not null, storage_path text not null, media_type text not null check (media_type in ('image','video')), thumbnail_url text, title text check (char_length(title)<=120), description text check (char_length(description)<=1000), hidden boolean not null default false, created_at timestamptz not null default now());
create table likes(post_id uuid references posts on delete cascade, user_id uuid references profiles on delete cascade, primary key(post_id,user_id));
create table comments(id uuid primary key default gen_random_uuid(), post_id uuid not null references posts on delete cascade, user_id uuid not null references profiles on delete cascade, parent_id uuid references comments on delete cascade, body text not null check (char_length(body) between 1 and 1000), created_at timestamptz not null default now());
create table reports(id uuid primary key default gen_random_uuid(), post_id uuid not null references posts on delete cascade, user_id uuid not null references profiles on delete cascade, reason text, created_at timestamptz default now(), unique(post_id,user_id));
create index posts_created_idx on posts(created_at desc);
create index posts_user_idx on posts(user_id);
create index comments_post_idx on comments(post_id, created_at);

create function is_admin() returns boolean language sql stable security definer set search_path=public as $$ select coalesce((select is_admin from profiles where id=auth.uid()),false) $$;
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into profiles(id,name,avatar_url) values(new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), new.raw_user_meta_data->>'avatar_url'); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
create function limit_posts() returns trigger language plpgsql as $$ begin if (select count(*) from posts where user_id=new.user_id and created_at>now()-interval '1 hour')>=10 then raise exception 'Límite: 10 publicaciones por hora'; end if; return new; end $$;
create trigger posts_rate before insert on posts for each row execute function limit_posts();

alter table profiles enable row level security; alter table posts enable row level security; alter table likes enable row level security; alter table comments enable row level security; alter table reports enable row level security;
revoke update on profiles from anon, authenticated; grant update(name, avatar_url) on profiles to authenticated;

create policy "profiles read" on profiles for select using (true);
create policy "profiles update own" on profiles for update to authenticated using (id=auth.uid());
create policy "posts read" on posts for select using (not hidden or user_id=auth.uid() or is_admin());
create policy "posts insert own" on posts for insert to authenticated with check (user_id=auth.uid());
create policy "posts update admin" on posts for update to authenticated using (is_admin());
create policy "posts delete own/admin" on posts for delete to authenticated using (user_id=auth.uid() or is_admin());
create policy "likes read" on likes for select using (true);
create policy "likes insert own" on likes for insert to authenticated with check (user_id=auth.uid());
create policy "likes delete own" on likes for delete to authenticated using (user_id=auth.uid());
create policy "comments read" on comments for select using (true);
create policy "comments insert own" on comments for insert to authenticated with check (user_id=auth.uid());
create policy "comments delete own/admin" on comments for delete to authenticated using (user_id=auth.uid() or is_admin());
create policy "reports insert own" on reports for insert to authenticated with check (user_id=auth.uid());
create policy "reports admin delete" on reports for delete to authenticated using (is_admin());
create policy "reports admin read" on reports for select to authenticated using (is_admin());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('media','media',true,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime']);
create policy "media read" on storage.objects for select using (bucket_id='media');
create policy "media insert" on storage.objects for insert to authenticated with check (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "media delete" on storage.objects for delete to authenticated using (bucket_id='media' and ((storage.foldername(name))[1]=auth.uid()::text or is_admin()));

alter publication supabase_realtime add table posts;
-- Para hacerte admin: update profiles set is_admin=true where id='TU-UUID';
