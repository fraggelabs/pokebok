-- Eight more themes, one for each artwork tag that had none. Like all themes they show cards only
-- once tags are approved at /admin/review.
insert into public.themes (slug, title, description, tag_slugs, sort_order) values
  ('golden-hour', 'Golden Hour', 'Sunsets and warm evening light.', array['sunset'], 70),
  ('big-skies', 'Big Skies', 'Wide skies, drifting clouds and Pokémon in flight.', array['sky'], 80),
  ('into-the-woods', 'Into the Woods', 'Forests, tall trees and dappled light.', array['forest'], 90),
  ('city-lights', 'City Lights', 'Streets, rooftops and Pokémon in the city.', array['city'], 100),
  ('snack-time', 'Snack Time', 'Treats, picnics and Pokémon who love to eat.', array['food'], 110),
  ('autumn-leaves', 'Autumn Leaves', 'Falling leaves and warm autumn colors.', array['autumn'], 120),
  ('mountain-air', 'Mountain Air', 'Peaks, cliffs and rocky trails.', array['mountains'], 130),
  ('better-together', 'Better Together', 'Friends, families and whole crowds of Pokémon.', array['multiple-pokemon'], 140)
on conflict (slug) do nothing;
