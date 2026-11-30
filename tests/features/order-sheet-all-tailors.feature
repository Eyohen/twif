Feature: Order sheets name every assigned tailor
  The Order Sheets list and the order sheet itself used to name the first tailor
  and hide the rest behind "+ more". Every tailor assigned is shown by name, as
  the Production section does.

  Scenario Outline: The <role> sees both tailors in the list and on the order sheet
    Given an order sheet with two tailors assigned to it
    When the <role> opens the Order Sheets list
    Then the list row should name both tailors and no "more"
    When the <role> opens that order sheet
    Then the order sheet should list both tailors under Tailors
    And the extra tailor is removed again

    Examples:
      | role          |
      | Store Manager |
      | Owner         |
      | Administrator |
