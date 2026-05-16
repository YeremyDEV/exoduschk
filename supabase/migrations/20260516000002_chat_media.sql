-- Add media_url to support_messages
ALTER TABLE public.support_messages ADD COLUMN IF NOT EXISTS media_url TEXT NULL;

-- Add media_url to group_messages
ALTER TABLE public.group_messages ADD COLUMN IF NOT EXISTS media_url TEXT NULL;

-- Create Storage bucket for chat media
INSERT INTO storage.buckets (id, name, public) 
VALUES ('chat_media', 'chat_media', true)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS policies for chat_media
CREATE POLICY "Public Access" 
ON storage.objects FOR SELECT 
USING ( bucket_id = 'chat_media' );

CREATE POLICY "Authenticated users can upload media" 
ON storage.objects FOR INSERT 
TO authenticated
WITH CHECK ( bucket_id = 'chat_media' );

CREATE POLICY "Users can update their own media"
ON storage.objects FOR UPDATE
TO authenticated
USING ( bucket_id = 'chat_media' AND auth.uid() = owner );

CREATE POLICY "Users can delete their own media"
ON storage.objects FOR DELETE
TO authenticated
USING ( bucket_id = 'chat_media' AND auth.uid() = owner );