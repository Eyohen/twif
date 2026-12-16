Feature: Only the Owner and Admin change the memberships
  The Elite discount and what it takes to qualify are the business's own decisions.
  Anyone signed in can read them (the invoice screen needs the discount), but only the
  Owner and Admin can change, add or remove one.

  Scenario Outline: The <role> cannot change a membership
    Then the <role> should be refused when changing the Elite membership
    And the <role> should be refused when adding a membership
    And the <role> should be refused when removing a membership

    Examples:
      | role               |
      | Store Manager      |
      | Accountant         |
      | Production Manager |
      | Inventory Manager  |
      | Tailor             |

  Scenario Outline: The <role> can still read the memberships
    Then the <role> should be able to read the memberships

    Examples:
      | role          |
      | Store Manager |
      | Tailor        |
