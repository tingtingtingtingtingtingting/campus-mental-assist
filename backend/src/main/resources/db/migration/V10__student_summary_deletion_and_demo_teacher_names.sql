ALTER TABLE ai_summary ADD COLUMN deleted_at DATETIME(3);

-- Replace only unchanged demonstration profiles.
UPDATE teacher SET name='张明远'
WHERE id='tea_001' AND account_id='acc_tea_001' AND employee_number='T001' AND name='张老师';
UPDATE teacher SET name='李舒宁'
WHERE id='tea_002' AND account_id='acc_tea_002' AND employee_number='T002' AND name='李老师';
UPDATE teacher SET name='王思齐'
WHERE id='tea_003' AND account_id='acc_tea_003' AND employee_number='T003' AND name='王老师';
