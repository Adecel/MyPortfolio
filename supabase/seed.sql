-- Starter content: what the portfolio shows today. Run once, after schema.sql.
-- After that, edit everything from the dashboard at /admin.

insert into public.profile (
  id, first_name, last_name, roles_en, roles_fr, level,
  title_en, title_fr, bio_en, bio_fr,
  class_en, class_fr, element_en, element_fr, special_move_en, special_move_fr, status_en, status_fr,
  contact_desc_en, contact_desc_fr,
  email, github_url, linkedin_url, twitter_url, resume_url
) values (
  1, 'Rusty', 'Mabiala',
  array['web apps.','mobile apps.','APIs.','dev tools.','dashboards.','games.','more or less everything.'],
  array['des applications web.','des applications mobiles.','des APIs.','des outils de développement.','des tableaux de bord.','des jeux.','plus ou moins tout.'],
  'Lv. 99',
  'The developer who builds more or less everything',
  'Le développeur qui construit plus ou moins tout',
  'As an experienced and motivated full-stack developer with a background in Application Development from Cape Peninsula University of Technology (CPUT), I bring proven expertise in designing, developing, and maintaining scalable software solutions. I am passionate about continuous learning and committed to leveraging my technical skills and industry experience to deliver high-quality results. I thrive in collaborative environments and am eager to contribute to the success of your software development team.',
  'Développeur full-stack expérimenté et motivé, diplômé en développement d''applications de la Cape Peninsula University of Technology (CPUT), j''ai fait mes preuves dans la conception, le développement et la maintenance de solutions logicielles évolutives. Passionné par l''apprentissage continu, je mets mes compétences techniques et mon expérience au service de résultats de grande qualité. J''aime travailler en équipe et je suis prêt à contribuer au succès de votre équipe de développement.',
  'Full-stack developer', 'Développeur full-stack',
  'Code and coffee', 'Code et café',
  'Idea to shipped product', 'De l''idée au produit livré',
  'Open to new quests', 'Ouvert à de nouvelles quêtes',
  'Got a product to build, a team that needs another player, or a wild idea? Send a message and let''s write the next episode together.',
  'Vous avez un produit à construire, une équipe qui a besoin d''un autre joueur, ou une idée folle ? Envoyez un message et écrivons le prochain épisode ensemble.',
  'rustymabiala150@gmail.com',
  'https://github.com/Adecel',
  'https://www.linkedin.com/in/adecelrusty-mabiala-2830aa1a8/',
  'https://twitter.com',
  null
) on conflict (id) do nothing;

insert into public.stat_bars (label_en, label_fr, value, position) values
  ('Frontend',  'Frontend',      92, 1),
  ('Back end',  'Back-end',      88, 2),
  ('Mobile',    'Mobile',        80, 3),
  ('DevOps',    'DevOps',        74, 4),
  ('UI design', 'Conception UI', 70, 5);

insert into public.skill_groups (name_en, name_fr, glyph, skills, position) values
  ('Frontend', 'Frontend', '攻', array['JavaScript','HTML5 & CSS3','TypeScript','Laravel & PHP','Vue','React'], 1),
  ('Back end', 'Back-end', '守', array['C# & .NET','Java','C & C++','Python3','SQL','REST','GraphQL','Node.js'], 2),
  ('Data',     'Données',  '記', array['SQL','PostgreSQL','MongoDB','Redis','Firebase','Supabase'], 3),
  ('Mobile',   'Mobile',   '速', array['Android','React Native','Flutter','Expo','PWA'], 4),
  ('DevOps',   'DevOps',   '鋼', array['Docker','Linux','CI/CD','AWS','Azure','Nginx'], 5),
  ('Tools',    'Outils',   '術', array['Git','Figma','Vite','Jest','Playwright'], 6);

insert into public.projects (title, description_en, description_fr, tags, color_from, color_to, glyph, position) values
  ('Kanban no Kiseki', 'A real-time project board where teams drag, comment and ship together, with live cursors.', 'Un tableau de projet en temps réel où les équipes déplacent, commentent et livrent ensemble, avec des curseurs en direct.', array['React','Node.js','WebSockets','PostgreSQL'], '#ff5d8f', '#ffc24b', '速', 1),
  ('Pocket Market', 'A mobile marketplace with chat, payments and offline-first listings.', 'Une place de marché mobile avec messagerie, paiements et annonces disponibles hors ligne.', array['React Native','Firebase','Stripe'], '#3fd0c9', '#2a6fdb', '市', 2),
  ('Sentinel', 'An API gateway with rate limits, auth and a live monitoring dashboard.', 'Une passerelle d''API avec limitation de débit, authentification et tableau de bord de supervision en direct.', array['Go','Redis','Grafana'], '#2a1846', '#e8577a', '守', 3),
  ('Hikari UI', 'A themeable component library with accessible primitives and docs.', 'Une bibliothèque de composants personnalisable, accessible et documentée.', array['TypeScript','Storybook','CSS'], '#ffc24b', '#ff7a45', '光', 4),
  ('Shadow Deploy', 'One-command preview environments for every pull request.', 'Des environnements de prévisualisation en une commande pour chaque pull request.', array['Docker','GitHub Actions','AWS'], '#1b0e22', '#6b2a6e', '影', 5),
  ('Pixel Ronin', 'A fast browser action game with hand-tuned physics and pixel art.', 'Un jeu d''action rapide dans le navigateur, avec une physique réglée à la main et du pixel art.', array['Canvas','TypeScript','Web Audio'], '#e8384f', '#6b2a6e', '侍', 6);

insert into public.story_arcs (label_en, label_fr, title_en, title_fr, text_en, text_fr, position) values
  ('Origin arc', 'Arc des origines', 'First line of code', 'Première ligne de code', 'Curiosity about how websites worked turned into late nights of tutorials and broken builds.', 'La curiosité pour le fonctionnement des sites web s''est transformée en nuits de tutoriels et de builds cassés.', 1),
  ('Training arc', 'Arc de l''entraînement', 'Learning the fundamentals', 'Apprendre les bases', 'Algorithms, databases and the web stack, built one side project at a time.', 'Algorithmes, bases de données et stack web, un projet personnel à la fois.', 2),
  ('Freelance arc', 'Arc freelance', 'Shipping for real clients', 'Livrer pour de vrais clients', 'Sites, apps and APIs for real people with real deadlines.', 'Des sites, des applications et des APIs pour de vraies personnes avec de vraies échéances.', 3),
  ('Current arc', 'Arc actuel', 'Building everything', 'Tout construire', 'Full-stack products from idea to launch. The next chapter is still being written.', 'Des produits full-stack de l''idée au lancement. Le prochain chapitre reste à écrire.', 4);
