package admin

import (
	"context"
	"encoding/json"
)

func (h *Handler) syncDerivedRules(ctx context.Context, productID string, in productWrite, includeDefaults bool) error {
	type derived struct {
		field, op, severity, msg string
		value                    any
	}
	wanted := []derived{}
	if in.MinIncome != nil {
		wanted = append(wanted, derived{"monthly_income", "gte", "hard", "This product usually needs enough income to keep repayments affordable.", *in.MinIncome})
	}
	if in.MaxAge != nil {
		wanted = append(wanted, derived{"age", "lte", "hard", "You should typically complete repayment before age {value}.", *in.MaxAge})
	}
	if in.MinEquityPct != nil {
		wanted = append(wanted, derived{"equity_pct", "gte", "hard", "Minimum equity contribution is typically {value}%.", *in.MinEquityPct})
	}
	if in.MinLoanAmount != nil {
		wanted = append(wanted, derived{"loan_amount", "gte", "hard", "Minimum loan amount is typically {value}.", *in.MinLoanAmount})
	}
	if in.MaxLoanAmount != nil {
		wanted = append(wanted, derived{"loan_amount", "lte", "hard", "Maximum loan amount is typically {value}.", *in.MaxLoanAmount})
	}

	keep := map[string]bool{}
	for i, r := range wanted {
		keep[r.field+"|"+r.op] = true
		raw, _ := json.Marshal(r.value)
		res, err := h.db.ExecContext(ctx, `
			UPDATE mortgage_rules
			SET value=$4::jsonb, severity=$5, message_template=$6, sort_order=$7, active=TRUE, updated_at=NOW()
			WHERE product_id=$1::uuid AND field=$2 AND operator=$3
		`, productID, r.field, r.op, string(raw), r.severity, r.msg, i)
		if err != nil {
			return err
		}
		n, _ := res.RowsAffected()
		if n == 0 {
			if _, err := h.db.ExecContext(ctx, `
				INSERT INTO mortgage_rules (product_id, field, operator, value_type, value, severity, message_template, sort_order)
				VALUES ($1::uuid,$2,$3,'number',$4::jsonb,$5,$6,$7)
			`, productID, r.field, r.op, string(raw), r.severity, r.msg, i); err != nil {
				return err
			}
		}
	}
	derivedKeys := [][2]string{
		{"monthly_income", "gte"}, {"age", "lte"}, {"equity_pct", "gte"}, {"loan_amount", "gte"}, {"loan_amount", "lte"},
	}
	for _, k := range derivedKeys {
		if keep[k[0]+"|"+k[1]] {
			continue
		}
		if _, err := h.db.ExecContext(ctx, `
			UPDATE mortgage_rules SET active=FALSE, updated_at=NOW()
			WHERE product_id=$1::uuid AND field=$2 AND operator=$3
		`, productID, k[0], k[1]); err != nil {
			return err
		}
	}

	if includeDefaults {
		defaults := []struct {
			field, op, valType, val, severity, msg string
			sort                                   int
		}{
			{"employment_type", "in", "list", `["salaried","civil_servant"]`, "hard", "HomeOwners’s automated review currently supports salary-account workers.", 20},
			{"salary_months", "gte", "number", "6", "hard", "We look for about 6 months of clear salary credits on one account.", 21},
			{"iti_pct", "lte", "number", "35", "soft", "Keeping repayments near or below {value}% of income improves fit.", 22},
		}
		for _, d := range defaults {
			var exists int
			_ = h.db.QueryRowContext(ctx, `
				SELECT 1 FROM mortgage_rules WHERE product_id=$1::uuid AND field=$2 AND operator=$3 LIMIT 1
			`, productID, d.field, d.op).Scan(&exists)
			if exists == 1 {
				continue
			}
			if _, err := h.db.ExecContext(ctx, `
				INSERT INTO mortgage_rules (product_id, field, operator, value_type, value, severity, message_template, sort_order)
				VALUES ($1::uuid,$2,$3,$4,$5::jsonb,$6,$7,$8)
			`, productID, d.field, d.op, d.valType, d.val, d.severity, d.msg, d.sort); err != nil {
				return err
			}
		}
	}
	return nil
}

func (h *Handler) ensureDefaultDocuments(ctx context.Context, productID string) error {
	var n int
	if err := h.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM mortgage_product_documents WHERE product_id=$1::uuid`, productID).Scan(&n); err != nil {
		return err
	}
	if n > 0 {
		return nil
	}
	codes := []string{"valid_id", "payslips_3m", "employment_letter", "salary_statements_6m", "offer_letter", "title_docs"}
	for _, code := range codes {
		if _, err := h.db.ExecContext(ctx, `
			INSERT INTO mortgage_product_documents (product_id, document_type_code, label, category, required, instructions)
			SELECT $1::uuid, code, label, category, TRUE, ''
			FROM document_types WHERE code=$2
		`, productID, code); err != nil {
			return err
		}
	}
	return nil
}
