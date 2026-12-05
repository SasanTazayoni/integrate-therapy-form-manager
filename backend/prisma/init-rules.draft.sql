-- Database rules Prisma cannot express. Appended to the init migration after Prisma's generated SQL.

CREATE UNIQUE INDEX form_one_pending_per_client_type ON form(client_id, form_type) WHERE status = 'pending';

ALTER TABLE form
  ADD CONSTRAINT form_submitted_matches_status CHECK ((status = 'submitted') = (submitted_at IS NOT NULL)),
  ADD CONSTRAINT form_revoked_matches_status CHECK ((status = 'revoked') = (revoked_at IS NOT NULL)),
  ADD CONSTRAINT form_expiry_after_sent CHECK (token_expires_at > token_sent_at),
  ADD CONSTRAINT form_submitted_within_window
    CHECK (submitted_at IS NULL OR submitted_at BETWEEN token_sent_at AND token_expires_at),
  ADD CONSTRAINT form_revoked_after_sent
    CHECK (revoked_at IS NULL OR revoked_at >= token_sent_at),
  ADD CONSTRAINT form_token_hash_is_sha256 CHECK (token_hash ~ '^[0-9a-f]{64}$');

ALTER TABLE client
  ADD CONSTRAINT client_inactive_matches_date CHECK ((status = 'inactive') = (inactivated_at IS NOT NULL)),
  ADD CONSTRAINT client_email_normalised CHECK (email = lower(email) AND email !~ '^\s|\s$'),
  ADD CONSTRAINT client_name_length CHECK (name IS NULL OR (char_length(name) <= 100 AND name ~ '\S')),
  ADD CONSTRAINT client_dob_from_1900 CHECK (dob IS NULL OR dob >= DATE '1900-01-01');

ALTER TABLE bdi_result
  ADD CONSTRAINT bdi_result_form_type CHECK (form_type = 'BECKS'),
  ADD CONSTRAINT bdi_result_score_range CHECK (bdi_score BETWEEN 0 AND 63);

ALTER TABLE bai_result
  ADD CONSTRAINT bai_result_form_type CHECK (form_type = 'BURNS'),
  ADD CONSTRAINT bai_result_score_range CHECK (bai_score BETWEEN 0 AND 99);

-- YSQ schema with n items scored 1-6: score is between n and 6n. The 456 score (sum of answers 4-6) is 0 or
-- at least 4, never above the score, and at least score - 3n, since answers of 1-3 contribute at most 3n.
ALTER TABLE ysq_result
  ADD CONSTRAINT ysq_result_form_type CHECK (form_type = 'YSQ'),
  ADD CONSTRAINT ysq_result_ed_range CHECK (ysq_ed_score BETWEEN 9 AND 54 AND ysq_ed_456 <= ysq_ed_score AND (ysq_ed_456 = 0 OR ysq_ed_456 >= 4) AND ysq_ed_456 >= ysq_ed_score - 27),
  ADD CONSTRAINT ysq_result_ab_range CHECK (ysq_ab_score BETWEEN 17 AND 102 AND ysq_ab_456 <= ysq_ab_score AND (ysq_ab_456 = 0 OR ysq_ab_456 >= 4) AND ysq_ab_456 >= ysq_ab_score - 51),
  ADD CONSTRAINT ysq_result_ma_range CHECK (ysq_ma_score BETWEEN 17 AND 102 AND ysq_ma_456 <= ysq_ma_score AND (ysq_ma_456 = 0 OR ysq_ma_456 >= 4) AND ysq_ma_456 >= ysq_ma_score - 51),
  ADD CONSTRAINT ysq_result_si_range CHECK (ysq_si_score BETWEEN 10 AND 60 AND ysq_si_456 <= ysq_si_score AND (ysq_si_456 = 0 OR ysq_si_456 >= 4) AND ysq_si_456 >= ysq_si_score - 30),
  ADD CONSTRAINT ysq_result_ds_range CHECK (ysq_ds_score BETWEEN 15 AND 90 AND ysq_ds_456 <= ysq_ds_score AND (ysq_ds_456 = 0 OR ysq_ds_456 >= 4) AND ysq_ds_456 >= ysq_ds_score - 45),
  ADD CONSTRAINT ysq_result_fa_range CHECK (ysq_fa_score BETWEEN 9 AND 54 AND ysq_fa_456 <= ysq_fa_score AND (ysq_fa_456 = 0 OR ysq_fa_456 >= 4) AND ysq_fa_456 >= ysq_fa_score - 27),
  ADD CONSTRAINT ysq_result_di_range CHECK (ysq_di_score BETWEEN 15 AND 90 AND ysq_di_456 <= ysq_di_score AND (ysq_di_456 = 0 OR ysq_di_456 >= 4) AND ysq_di_456 >= ysq_di_score - 45),
  ADD CONSTRAINT ysq_result_vu_range CHECK (ysq_vu_score BETWEEN 12 AND 72 AND ysq_vu_456 <= ysq_vu_score AND (ysq_vu_456 = 0 OR ysq_vu_456 >= 4) AND ysq_vu_456 >= ysq_vu_score - 36),
  ADD CONSTRAINT ysq_result_eu_range CHECK (ysq_eu_score BETWEEN 11 AND 66 AND ysq_eu_456 <= ysq_eu_score AND (ysq_eu_456 = 0 OR ysq_eu_456 >= 4) AND ysq_eu_456 >= ysq_eu_score - 33),
  ADD CONSTRAINT ysq_result_sb_range CHECK (ysq_sb_score BETWEEN 10 AND 60 AND ysq_sb_456 <= ysq_sb_score AND (ysq_sb_456 = 0 OR ysq_sb_456 >= 4) AND ysq_sb_456 >= ysq_sb_score - 30),
  ADD CONSTRAINT ysq_result_ss_range CHECK (ysq_ss_score BETWEEN 17 AND 102 AND ysq_ss_456 <= ysq_ss_score AND (ysq_ss_456 = 0 OR ysq_ss_456 >= 4) AND ysq_ss_456 >= ysq_ss_score - 51),
  ADD CONSTRAINT ysq_result_ei_range CHECK (ysq_ei_score BETWEEN 9 AND 54 AND ysq_ei_456 <= ysq_ei_score AND (ysq_ei_456 = 0 OR ysq_ei_456 >= 4) AND ysq_ei_456 >= ysq_ei_score - 27),
  ADD CONSTRAINT ysq_result_us_range CHECK (ysq_us_score BETWEEN 16 AND 96 AND ysq_us_456 <= ysq_us_score AND (ysq_us_456 = 0 OR ysq_us_456 >= 4) AND ysq_us_456 >= ysq_us_score - 48),
  ADD CONSTRAINT ysq_result_et_range CHECK (ysq_et_score BETWEEN 11 AND 66 AND ysq_et_456 <= ysq_et_score AND (ysq_et_456 = 0 OR ysq_et_456 >= 4) AND ysq_et_456 >= ysq_et_score - 33),
  ADD CONSTRAINT ysq_result_is_range CHECK (ysq_is_score BETWEEN 15 AND 90 AND ysq_is_456 <= ysq_is_score AND (ysq_is_456 = 0 OR ysq_is_456 >= 4) AND ysq_is_456 >= ysq_is_score - 45),
  ADD CONSTRAINT ysq_result_as_range CHECK (ysq_as_score BETWEEN 14 AND 84 AND ysq_as_456 <= ysq_as_score AND (ysq_as_456 = 0 OR ysq_as_456 >= 4) AND ysq_as_456 >= ysq_as_score - 42),
  ADD CONSTRAINT ysq_result_np_range CHECK (ysq_np_score BETWEEN 11 AND 66 AND ysq_np_456 <= ysq_np_score AND (ysq_np_456 = 0 OR ysq_np_456 >= 4) AND ysq_np_456 >= ysq_np_score - 33),
  ADD CONSTRAINT ysq_result_pu_range CHECK (ysq_pu_score BETWEEN 14 AND 84 AND ysq_pu_456 <= ysq_pu_score AND (ysq_pu_456 = 0 OR ysq_pu_456 >= 4) AND ysq_pu_456 >= ysq_pu_score - 42);

ALTER TABLE smi_result
  ADD CONSTRAINT smi_result_form_type CHECK (form_type = 'SMI'),
  ADD CONSTRAINT smi_result_vc_range CHECK (smi_vc_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_ac_range CHECK (smi_ac_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_ec_range CHECK (smi_ec_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_ic_range CHECK (smi_ic_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_uc_range CHECK (smi_uc_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_cc_range CHECK (smi_cc_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_cs_range CHECK (smi_cs_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_dp_range CHECK (smi_dp_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_dss_range CHECK (smi_dss_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_sa_range CHECK (smi_sa_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_ba_range CHECK (smi_ba_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_pp_range CHECK (smi_pp_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_dc_range CHECK (smi_dc_score BETWEEN 1 AND 6),
  ADD CONSTRAINT smi_result_ha_range CHECK (smi_ha_score BETWEEN 1 AND 6);
