-- Legenda da foto de destaque. Correr uma vez na base de dados. Só acrescenta uma coluna; não altera notícias.
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS image_caption TEXT;
NOTIFY pgrst, 'reload schema';
