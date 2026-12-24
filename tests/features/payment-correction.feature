Feature: Owner and Admin can correct a payment recorded in error
  An invoice recorded as Fully Paid by mistake can be put right by the Owner or Admin, in
  any direction, with a reason. The balance is worked out again, the payments already on the
  invoice stay in its history, and who corrected it, when, from what, to what and why is
  logged. Nobody else can do it, and saving an ordinary edit does not change the status.

  Background:
    Given an invoice for 50000 recorded as Fully Paid

  Scenario Outline: The <role> corrects Fully Paid back to Unpaid
    When the <role> corrects it to Unpaid because "Payment was never received"
    Then the invoice should read Unpaid with 50000 balance due and nothing recorded as paid
    And the earlier payment should still be in the payment history
    And the audit trail should show <name>, Fully Paid to Unpaid and the reason "Payment was never received"

    Examples:
      | role          | name  |
      | Owner         | Jenni |
      | Administrator | Jim   |

  Scenario: Fully Paid becomes Partially Paid with the amount actually received
    When the Owner corrects it to Partially Paid with 20000 received because "Only the deposit came in"
    Then the invoice should read Partial Paid with 30000 balance due and 20000 recorded as paid

  Scenario: An Unpaid invoice can be corrected back to Fully Paid and each step is logged
    When the Owner corrects it to Unpaid because "Wrong invoice marked"
    And the Owner corrects it to Fully Paid because "Customer did pay after all"
    Then the invoice should read Fully Paid with 0 balance due and 50000 recorded as paid
    And the audit trail should have 2 entries

  Scenario: A correction needs a reason
    When the Owner corrects it to Unpaid because ""
    Then the correction should be refused with "Say why"
    And the invoice should still read Fully Paid

  Scenario: Partially Paid needs an amount below the total
    When the Owner corrects it to Partially Paid with 50000 received because "Not really partial"
    Then the correction should be refused with "above 0 and below"

  Scenario Outline: The <role> cannot correct a payment record
    When the <role> corrects it to Unpaid because "Trying it"
    Then the correction should be refused as not allowed
    And the invoice should still read Fully Paid

    Examples:
      | role          |
      | Accountant    |
      | Store Manager |

  Scenario: Rejecting the Accountant's approval does not change the payment status, but the correction does
    When the Owner withdraws the approval
    Then the invoice should still read Fully Paid
    When the Owner corrects it to Unpaid because "Payment was never received"
    Then the invoice should read Unpaid with 50000 balance due and nothing recorded as paid

  Scenario: The Owner corrects the invoice from its edit page
    When the Owner opens that invoice's edit page
    And chooses to correct it to Unpaid giving the reason "Recorded against the wrong customer"
    Then the page should say the payment record was corrected
    And the invoice should read Unpaid with 50000 balance due and nothing recorded as paid
