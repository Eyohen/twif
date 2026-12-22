Feature: The Inventory Manager can see, change and recall their pending stock adjustments
  Every addition or deduction sent for approval is listed for the Inventory Manager with its
  item, type, quantity, store, date and status. Until the Owner or Admin decides, it can be
  edited or recalled; after that it is locked.

  Scenario: Pending adjustments are listed with their details
    Given the Inventory Manager has sent an addition of 10 yards and a deduction of 2 yards for different items
    And I am signed in as the Inventory Manager
    When I open My Stock Adjustments
    Then both adjustments should be listed as pending with item, type, quantity, store and date

  Scenario: A pending adjustment can be edited
    Given the Inventory Manager has sent an addition of 10 yards and a deduction of 2 yards for different items
    And I am signed in as the Inventory Manager
    When I open My Stock Adjustments
    And I edit the addition to a deduction of 3 yards
    Then that adjustment should read Deduction of 3 and still be pending
    And the Owner should see the updated request waiting

  Scenario: A recalled adjustment leaves the approval queue
    Given the Inventory Manager has sent an addition of 10 yards and a deduction of 2 yards for different items
    And I am signed in as the Inventory Manager
    When I open My Stock Adjustments
    And I recall the addition
    Then the addition should no longer be in the pending list
    And the Owner should no longer see it waiting
    And the Owner approving it should be refused as recalled
    And the stock should be unchanged

  Scenario: An approved adjustment is locked
    Given the Inventory Manager has sent an addition of 10 yards and a deduction of 2 yards for different items
    When the Owner approves the addition
    Then the stock of that item should have gone up by 10
    And the Inventory Manager changing or recalling it should be refused as already approved

  Scenario: Two adjustments to the same item both count when approved
    Given the Inventory Manager has sent two additions of 5 yards for the same item
    When the Owner approves both
    Then the stock of that item should have gone up by 10

  Scenario Outline: The <role> cannot change or recall the Inventory Manager's adjustment
    Given the Inventory Manager has sent an addition of 10 yards and a deduction of 2 yards for different items
    Then the <role> changing or recalling it should be refused as not allowed

    Examples:
      | role           |
      | Owner          |
      | Administrator  |
      | Store Manager  |

  Scenario: The figures come from the server, not from what the client sends
    Given the Inventory Manager sends an addition of 10 yards claiming the stock would become 9999
    Then the request should hold the stock worked out by the server

  Scenario: Another Inventory Manager cannot change or recall someone else's adjustment
    Given the Inventory Manager has sent an addition of 10 yards and a deduction of 2 yards for different items
    Then a second Inventory Manager changing or recalling it should be refused as not allowed
    And the second Inventory Manager's list should not include it

  Scenario: A request changed after the Owner opened it cannot be approved on the old view
    Given the Inventory Manager has sent an addition of 10 yards and a deduction of 2 yards for different items
    When the Owner opens the approval queue and then the Inventory Manager edits the addition
    Then the Owner approving the version they saw should be refused as changed
    And approving it again after reloading should succeed

  Scenario: A request sent before adjustments were recorded still shows in the list and can be recalled
    Given the Inventory Manager sent a stock request the old way, with no recorded movement
    And I am signed in as the Inventory Manager
    When I open the Inventory list
    Then the My Stock Adjustments button should show 1 or more pending
    When I open My Stock Adjustments
    Then the older request should be listed as a pending addition of 7 yards without an Edit button
    When I recall the older request
    Then the older request should no longer be in the pending list
