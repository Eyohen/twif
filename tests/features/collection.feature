Feature: Collection — the Store Manager tells the customer, then marks the order collected
  Production marks an order Ready. The Store Manager's "Ready for Collection" button
  tells the customer and puts the order on the collection to-do; "Mark Collected"
  clears it and closes the order.

  Scenario: The Store Manager tells the customer and then marks the order collected
    Given a Ready order whose customer has no email address
    And I am signed in as the Store Manager
    When I open that order from the Orders page
    Then I should see the Ready for Collection and Mark Collected buttons
    When I click Ready for Collection
    Then the order should be on the collection to-do with who told the customer and when
    And the Overview should list the order on the collection to-do
    When I click Mark Collected
    Then the order should read Collected and be off the collection to-do
    And the customer's own page should show the order as collected

  Scenario: The Store Manager can also mark the order collected from the Order Sheets page
    Given a Ready order whose customer has no email address
    And I am signed in as the Store Manager
    When I open that order from the Order Sheets page
    Then I should see the Ready for Collection and Mark Collected buttons
    When I click Ready for Collection
    And I click Mark Collected
    Then the order should read Collected and be off the collection to-do

  Scenario: A Ready order is on the collection to-do from the moment Production marks it Ready
    Given a Ready order whose customer has no email address
    And I am signed in as the Store Manager
    When I open the Overview
    Then the collection to-do should list the order as needing the customer told
    And the Pending Actions should include the orders to collect

  Scenario: Telling the customer is logged with who and when, on the order and on the to-do
    Given a Ready order whose customer has no email address
    And I am signed in as the Store Manager
    When I open that order from the Orders page
    And I click Ready for Collection
    Then the activity log should show Ready for Collection by Bola with a time
    When I open the Overview
    Then the collection to-do should list the order as told and waiting

  Scenario: Telling the customer twice is stopped unless it is a resend
    Given a Ready order whose customer has no email address
    When the Store Manager tells the customer the order is ready
    Then telling them again should be refused as already done
    And resending should be allowed and logged

  Scenario Outline: The <role> can also tell the customer and mark the order collected
    Given a Ready order whose customer has no email address
    And I am signed in as the <role>
    When I open that order from the Orders page
    Then I should see the Ready for Collection and Mark Collected buttons
    When I click Ready for Collection
    And I click Mark Collected
    Then the order should be recorded as collected by <name>

    Examples:
      | role          | name  |
      | Owner         | Jenni |
      | Administrator | Jim   |

  Scenario Outline: The <role> can do it from the Order Sheets page too
    Given a Ready order whose customer has no email address
    And I am signed in as the <role>
    When I open that order from the Order Sheets page
    Then I should see the Ready for Collection and Mark Collected buttons

    Examples:
      | role          |
      | Owner         |
      | Administrator |

  Scenario Outline: The <role> cannot tell the customer or mark an order collected
    Given a Ready order whose customer has no email address
    Then the <role> should be refused the collection actions

    Examples:
      | role               |
      | Production Manager |
      | Accountant         |
      | Tailor             |
      | Inventory Manager  |

  Scenario: An order Production has not marked Ready cannot be collected
    Given an approved order whose only department is the tailor's, which the tailor has started
    Then collecting it should be refused until Production marks it Ready
