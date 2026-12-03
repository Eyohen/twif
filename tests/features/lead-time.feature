Feature: Store Manager lead time, On Time or Delayed
  An order marked Ready is On Time when that happens on or before the delivery
  date the Store Manager chose, and Delayed when after it. It shows on the Orders
  tab, per store on the Owner and Admin Reports, and on each Store Manager's
  Overview for their own store only. It never uses the tailor's due date.

  Scenario Outline: An order marked ready reads <status> when the delivery date is <when>
    Given an order with a delivery date <when> that Production has marked ready
    And I am signed in as the Store Manager
    When I open the Orders page
    Then that order should read "<status>" in <colour> under Marked Ready

    Examples:
      | when      | status  | colour |
      | tomorrow  | On Time | green  |
      | today     | On Time | green  |
      | yesterday | Delayed | red    |

  Scenario: An order that is not ready shows no lead-time status
    Given an order with a delivery date tomorrow that is not marked ready yet
    And I am signed in as the Store Manager
    When I open the Orders page
    Then that order should show no lead-time status

  Scenario: The tailor's due date does not change the Store Manager's lead time
    Given an order with a delivery date tomorrow and a tailor due date yesterday that Production has marked ready
    And I am signed in as the Store Manager
    When I open the Orders page
    Then that order should read "On Time" in green under Marked Ready

  Scenario: The status is saved against the order
    Given an order with a delivery date yesterday that Production has marked ready
    Then the order should have its lead-time status saved as "Delayed"

  Scenario Outline: The <role> sees each store's percentages that add up on the Reports
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the <role>
    When I open the Reports page
    And I look at the store lead-time performance
    Then the Lekki row should match the stores' figures from the server
    And the on-time and delayed percentages should add up to 100 for stores with orders

    Examples:
      | role          |
      | Owner         |
      | Administrator |

  Scenario: A Store Manager's Overview has a Lead-Time Performance section
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the Store Manager
    Then the Overview should show the Lead-Time Performance for their own store

  Scenario: A Store Manager of one store gets that store's figures and no other
    Given an order with a delivery date yesterday that Production has marked ready
    When a Store Manager of the Lekki store asks for the lead-time statistics
    Then only the Lekki store should be in the answer
    And its figures should match the Owner's figures for Lekki

  Scenario Outline: The <role> cannot use the lead-time statistics
    When the <role> asks for the lead-time statistics
    Then the request should be refused as not allowed

    Examples:
      | role               |
      | Accountant         |
      | Production Manager |
      | Tailor             |
