Feature: Every listed activity notifies the roles responsible for it, at the agreed priority
  New order, fabric confirmation, stock-out, payment, discount approval, due-date change and
  Ready for Collection each tell the roles that act on them. Every notification carries the
  priority agreed for the role that receives it, and a phone treats the high ones as urgent.

  Scenario: A payment recorded reaches the Store Manager, Owner, Admin and Accountant
    Given an unpaid invoice raised by the Store Manager
    When the Store Manager records a payment on it
    Then the Store Manager, Owner, Administrator and Accountant should each be told "payment_recorded"

  Scenario: Confirming the fabric reaches Production, Inventory, the Owner and the Admin
    Given an order the Store Manager raised, with Production still working on it
    When the Production Manager confirms the fabric on it
    Then the Owner, Administrator, Production Manager and Inventory Manager should each be told "fabric_confirmed"

  Scenario: Moving the delivery date reaches Production, the Owner, the Admin and the Store Manager
    Given an order the Store Manager raised, with Production still working on it
    When the Owner moves the order's delivery date
    Then the Owner, Administrator, Production Manager and Store Manager should each be told "due_date_changed"

  Scenario: Moving a tailor's due date tells that tailor and the people who answer for the order
    Given an order the Store Manager raised, with Production still working on it
    And the tailor has been given the work
    When Production moves the tailor's due date
    Then the Tailor, Owner, Administrator, Production Manager and Store Manager should each be told "due_date_changed"

  Scenario Outline: A notification carries the priority agreed for <role>
    Then a notification for the <role> should carry the priority "<priority>" and push as <urgency>

    Examples:
      | role               | priority    | urgency                          |
      | Administrator      | Very High   | urgent and kept on screen        |
      | Production Manager | Very High   | urgent and kept on screen        |
      | Store Manager      | High        | urgent                           |
      | Inventory Manager  | High        | urgent                           |
      | Accountant         | Medium-High | normal                           |
      | Tailor             | Medium      | normal                           |
