Feature: The Accountant's audit trail names the submitter's real role
  The invoice review page used to print "Store Manager" beside whoever submitted the
  invoice, even the Owner. It now shows the role the person actually holds.

  Scenario Outline: An invoice raised by the <role> shows <label> on the review page
    Given an invoice raised by the <role>
    When the Accountant opens that invoice to check who raised it
    Then Submitted By should read "<name> (<label>)"
    And the audit timeline should say "by <name> (<label>)"

    Examples:
      | role          | name  | label         |
      | Owner         | Jenni | Owner         |
      | Administrator | Jim   | Admin         |
      | Store Manager | Bola  | Store Manager |
