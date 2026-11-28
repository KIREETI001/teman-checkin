CREATE TABLE public.checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  elder_name text,
  meds_taken boolean,
  mood text,
  symptoms text,
  urgency text CHECK (urgency IN ('low','med','high')),
  summary_en text,
  language text
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.checkins TO anon, authenticated;
GRANT ALL ON public.checkins TO service_role;
ALTER TABLE public.checkins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "demo public read" ON public.checkins FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "demo public insert" ON public.checkins FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE TABLE public.call_status (
  id int PRIMARY KEY,
  status text NOT NULL DEFAULT 'idle',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.call_status TO anon, authenticated;
GRANT ALL ON public.call_status TO service_role;
ALTER TABLE public.call_status ENABLE ROW LEVEL SECURITY;
CREATE POLICY "demo public read" ON public.call_status FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "demo public update" ON public.call_status FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

INSERT INTO public.call_status (id, status) VALUES (1, 'idle');

INSERT INTO public.checkins (created_at, elder_name, meds_taken, mood, symptoms, urgency, summary_en, language) VALUES
 (now() - interval '5 days', 'Ah Ma', true, 'happy', 'None', 'low', 'Ah Ma is feeling fine, took her blood pressure pills and went to the market.', 'Mandarin'),
 (now() - interval '4 days', 'Ah Ma', true, 'calm', 'None', 'low', 'Ah Ma slept well and took her pills. No complaints.', 'Mandarin'),
 (now() - interval '3 days', 'Ah Ma', true, 'okay', 'slight dizziness in the morning', 'med', 'Ah Ma took her pills but mentioned slight dizziness in the morning.', 'Mandarin'),
 (now() - interval '2 days', 'Ah Ma', false, 'tired', 'slight dizziness in the morning', 'med', 'Ah Ma forgot her pills and felt slightly dizzy in the morning.', 'Mandarin'),
 (now() - interval '1 day', 'Ah Ma', true, 'tired', 'slight dizziness in the morning', 'med', 'Ah Ma took her pills; dizziness in the morning again, otherwise okay.', 'Mandarin');

ALTER PUBLICATION supabase_realtime ADD TABLE public.checkins;
ALTER PUBLICATION supabase_realtime ADD TABLE public.call_status;