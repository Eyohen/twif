Feature: Owner and Admin can add or remove garments on an order sheet, after production is stopped
  The garments on an order are fixed for the Store Manager. An Owner or Admin can still correct
  the order by adding a garment or taking one off, and the change is recorded with who and when.

  Scenario Outline: The <role> adds a garment and takes the first one off a stopped order
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the <role> stops production on it
    And the <role> resubmits it adding a garment and taking the first garment off
    Then the order sheet should list only the added garment, back to Ready to Assign
    And the activity record should show who added and who took off a garment, and when, for <name>

    Examples:
      | role          | name  |
      | Owner         | Jenni |
      | Administrator | Jim   |

  Scenario: Adding a garment keeps the ones already on the order
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the Owner stops production on it
    And the Owner resubmits it adding a garment
    Then the order sheet should list 2 garments

  Scenario: An order cannot be left with no garments
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the Owner stops production on it
    Then resubmitting it with no garments should be refused

  Scenario: The Store Manager cannot add a garment
    Given a started order the Store Manager raised themselves
    When the Owner stops production on it
    Then the Store Manager adding a garment on resubmit should be refused

  Scenario: The Owner sees the buttons to add and remove garments on Edit & Resubmit, the Store Manager does not
    Given a started order the Store Manager raised themselves
    When the Owner stops production on it
    And I am signed in as the Owner
    And I open Edit & Resubmit for that order sheet
    Then there should be an Add more items button
    Given I am signed in as the Store Manager
    When I open Edit & Resubmit for that order sheet
    Then there should be no Add more items button

  Scenario: An Owner adding a garment by a normal edit is recorded too
    Given a started order the Store Manager raised themselves
    When the Owner adds a garment by editing the order sheet
    Then the activity record should show the Owner added a garment

  Scenario: The Store Manager changing the garments by a normal edit is refused
    Given a started order the Store Manager raised themselves
    Then the Store Manager adding a garment by editing the order sheet should be refused
