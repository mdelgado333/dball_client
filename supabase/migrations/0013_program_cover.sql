-- A program has two photos: the card one in Explore (programs.image_url, a wide
-- crop) and the cover at the top of the program screen (cover_url, taller, with
-- more of the picture). Optional: without a cover the program uses its card photo.
alter table public.programs
  add column if not exists cover_url text;
