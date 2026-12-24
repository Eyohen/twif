Feature: The customer's profile menu shows which section is selected, and invoices never show NaN
  Each menu item takes the customer to its section, highlights the item and flashes the
  section. An invoice without a visible amount shows its payment status, never "₦NaN"; an
  Elite member sees the real amount in naira.

  Scenario Outline: Choosing <item> highlights it and shows the section
    Given a customer with an order and a portal link
    When the customer opens their portal
    And the customer chooses "<item>" in the menu
    Then "<item>" should be the highlighted menu item and Dashboard should not
    And the "<section>" section should be on screen and marked

    Examples:
      | item            | section         |
      | Order History   | order-history   |
      | Contact Details | contact-details |
      | Membership      | membership      |
      | Saved Styles    | saved-styles    |

  Scenario: A customer who is not Elite sees no NaN on their invoices
    Given a customer with an order and a portal link
    When the customer opens their portal
    Then no invoice should show NaN

  Scenario: An Elite member sees each invoice amount in naira
    Given a customer with an order and a portal link
    And the Owner upgrades the customer to Elite
    When the customer opens their portal
    Then no invoice should show NaN
    And every invoice should show an amount in naira

  Scenario: The profile opens on the order the customer came from
    Given a customer with an order and a portal link
    And the customer has placed a newer order
    When the customer opens their portal
    Then Your Current Order should show the order from their link
    And the order history should list both orders
