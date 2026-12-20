package admin

import "testing"

func TestLenderProductWrite(t *testing.T) {
	const lenderID = "11111111-1111-1111-1111-111111111111"
	fields := productFields{Name: "Home loan", MortgageType: "commercial"}

	in, msg := lenderProductWrite(fields, lenderID, "NG")
	if msg != "" {
		t.Fatalf("valid product rejected: %q", msg)
	}
	if in.LenderID != lenderID || in.CountryCode != "NG" || in.VerificationStatus != "needs_verification" {
		t.Fatalf("server-controlled fields: got %+v", in)
	}

	fields.CountryCode = "GH"
	if _, msg := lenderProductWrite(fields, lenderID, "NG"); msg == "" {
		t.Fatal("expected a product outside the lender's country to be rejected")
	}
}
