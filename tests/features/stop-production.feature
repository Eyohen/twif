Feature: Owner and Admin can stop production on an order
  An order already in production can be stopped by the Owner or Admin, after which it is
  no longer active work and its order sheet can be deleted. Who stopped it and when is kept.

  Scenario: Stopping asks for confirmation and then stops the order
    Given an approved order whose only department is the tailor's, which the tailor has started
    And I am signed in as the Owner
    When I open the Production page for that order
    And I choose Stop Production
    Then nothing should be stopped until I confirm
    When I give the reason "Wrong fabric on the sheet" and confirm
    Then the order should be Stopped, recording Jenni, the time and the reason
    And the job should no longer count as active production

  Scenario Outline: The <role> can stop an order that is in production
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the <role> stops production on it
    Then the order should be Stopped, recording <name>, the time and the reason

    Examples:
      | role          | name  |
      | Owner         | Jenni |
      | Administrator | Jim   |

  Scenario Outline: The <role> cannot stop production
    Given an approved order whose only department is the tailor's, which the tailor has started
    Then the <role> should be refused when stopping production

    Examples:
      | role               |
      | Production Manager |
      | Store Manager      |
      | Accountant         |
      | Tailor             |

  Scenario: An order in production cannot be deleted until it is stopped
    Given an approved order whose only department is the tailor's, which the tailor has started
    Then deleting its order sheet should be refused as in production
    When the Owner stops production on it
    Then the Administrator should be able to delete its order sheet

  Scenario: Nobody can restart a stopped order by saving the sheet
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Owner stops production on it
    Then the Production Manager should be refused when setting it In Progress
    And the Tailor should be refused when setting it In Progress

  Scenario: An order that has not entered production has nothing to stop
    Given an approved order that is waiting to be assigned
    Then stopping production should be refused as not in production

  Scenario: A saved sheet cannot forge the collection record
    Given a Ready order whose customer has no email address
    Then saving the sheet with a made-up collection record should change nothing
    And saving the sheet as Completed should be refused

  Scenario: The Store Manager corrects a stopped order and resubmits it as a new job
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Owner stops production on it
    And I am signed in as the Store Manager
    When I open Edit & Resubmit for that order sheet
    Then the garment, quantity and fabric should be locked and the delivery date open
    When I correct the design notes and delivery date and resubmit
    Then the order should be back to Ready to Assign with the correction and no tailor
    And the Production Manager should see it as Ready to Assign

  Scenario: A resubmission cannot change the garment, quantity or fabric
    Given a started order the Store Manager raised themselves
    And the Owner stops production on it
    Then saving the stopped sheet directly as the Store Manager should be refused
    When the Store Manager resubmits it asking for a different garment, quantity and fabric
    Then the garment, quantity and fabric should be unchanged
    And saving the stopped sheet directly as the Store Manager should be refused
    When the Production Manager assigns the resubmitted order to the tailor
    Then saving the stopped sheet directly as the Store Manager should be refused

  Scenario: Only a stopped order can be resubmitted, and not by Production
    Given an approved order whose only department is the tailor's, which the tailor has started
    Then the Store Manager should be refused when resubmitting it with status 409
    When the Owner stops production on it
    Then the Production Manager should be refused when resubmitting it with status 403
