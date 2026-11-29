ALTER TABLE resume_documents ADD COLUMN include_page_numbers INTEGER
  CHECK (include_page_numbers IN (0, 1));
