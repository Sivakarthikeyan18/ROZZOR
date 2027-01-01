-- =============================================================================
-- ROZZOR — Optional Demonstration Seed Data (Separate from Production!)
-- =============================================================================
-- Run ONLY if you want initial placeholder data in a fresh ROZZOR Supabase
-- staging/development project. Notice the "UP TO 50% OFF" sample offer is
-- inserted with is_approved = false so it is NOT advertised until a CEO
-- explicitly approves and activates it.
-- =============================================================================

insert into public.categories (slug, name, short_name, description, image_url, sort_order) values
  ('mens-clothing-fabrics', 'Men''s Clothing & Fabrics', 'Men''s Clothing', 'Tailoring shirting, kurta fabrics, and coordinated menswear sets.', '/src/assets/images/cat_mens_clothing_1798733237407.jpg', 1),
  ('cotton-fabrics', 'Cotton Fabrics', 'Cotton Fabrics', 'Breathable plain weaves, combed cotton lengths, and yardage bolts.', '/src/assets/images/cat_cotton_fabrics_1798733238269.jpg', 2),
  ('readymade-garments', 'Readymade Garments', 'Readymade', 'Finished everyday kurtas, overshirts, and crisp cotton tunics.', '/src/assets/images/cat_readymade_garments_1798733237866.jpg', 3),
  ('dress-materials', 'Dress Materials', 'Dress Materials', 'Unstitched three-piece sets with coordinated borders and dupattas.', '/src/assets/images/cat_dress_materials_1798733238618.jpg', 4)
on conflict (slug) do nothing;

-- Sample promotion stored as PENDING APPROVAL (NOT displayed publicly until CEO approves)
insert into public.promotions (code, title, badge_text, description, discount_percent, is_approved, is_active) values
  ('ROZZOR-SEASON-50-DRAFT', 'Seasonal Textile Offer (Draft)', 'UP TO 50% OFF', 'Draft placeholder promotion awaiting CEO business confirmation before going live.', 50, false, false)
on conflict (code) do nothing;

-- Truthful, non-discount ticker messages for initial launch
insert into public.ticker_messages (text, icon_name, link_target, sort_order, is_active) values
  ('EXPLORE OUR LATEST COLLECTION', 'compass', '/catalog', 1, true),
  ('DISCOVER QUALITY FABRICS AT ROZZOR', 'layers', '/catalog?category=cotton-fabrics', 2, true),
  ('NEW ARRIVALS — EXPLORE NOW', 'arrow-right', '/catalog', 3, true),
  ('MEN''S CLOTHING, COTTON FABRICS, READYMADE & DRESS MATERIALS', 'tag', '/catalog', 4, true)
on conflict do nothing;

insert into public.site_settings (id) values (1) on conflict (id) do nothing;
