-- A student's own profile picture: a key in the private documents bucket, or null.
ALTER TABLE students ADD COLUMN photo_key text;
