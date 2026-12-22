Feature: Owner and Admin can correct fabric the Inventory Manager has allocated
  When fabric is released to the wrong job, or the wrong fabric is released, the
  Owner or Admin can replace it or take it off the job. Stock and the allocation
  records follow, whoever released it.

  Scenario Outline: The <role> removes a wrong allocation from the job sheet
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    And I am signed in as the <role>
    When I open that order in Production
    And I remove the allocated fabric
    Then that fabric should be back in stock
    And the order should have no allocation records for it
    And the garment should show no fabric released

    Examples:
      | role          |
      | Owner         |
      | Administrator |

  Scenario Outline: The <role> replaces a wrong allocation with another fabric
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    And I am signed in as the <role>
    When I open that order in Production
    And I replace it with 3 yards of the other fabric
    Then the first fabric should be back in stock
    And the other fabric should have 3 yards less in stock
    And the order should record only the other fabric
    And the job sheet should show the other fabric as allocated

    Examples:
      | role          |
      | Owner         |
      | Administrator |

  Scenario: A replacement that cannot be fulfilled leaves the original allocation alone
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    When the Owner tries to replace it with more of the other fabric than is held
    Then the replacement should be refused
    And the first fabric should still be allocated and its stock unchanged

  Scenario Outline: The <role> cannot replace or remove released fabric
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    When the <role> tries to replace or remove it through the API
    Then both requests should be refused as not allowed
    And the first fabric should still be allocated and its stock unchanged

    Examples:
      | role              |
      | Inventory Manager |
      | Store Manager     |

  Scenario Outline: The <role> revokes the allocation with the cross beside the fabric
    Given the fabric is chosen on the job before it is released
    And the Inventory Manager has allocated 4 yards of one fabric to an order
    And I am signed in as the <role>
    When I open that order in Production
    And I revoke the allocated fabric with the cross beside it
    Then that fabric should be back in stock
    And the order should have no allocation records for it
    And the garment should show no fabric released

    Examples:
      | role          |
      | Owner         |
      | Administrator |

  Scenario Outline: The <role> sees no cross beside fabric that has been released
    Given the fabric is chosen on the job before it is released
    And the Inventory Manager has allocated 4 yards of one fabric to an order
    And I am signed in as the <role>
    When I open that order in Production without correction tools
    Then there should be no cross to remove or revoke the allocated fabric
    And the first fabric should still be allocated and its stock unchanged

    Examples:
      | role               |
      | Production Manager |

  Scenario: Revoking one of two allocated fabrics returns only that one
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    When the Owner allocates both fabrics to it instead
    And the Owner revokes only the first fabric through the API
    Then the first fabric should be back in stock
    And the order should record only the other fabric
    And the other fabric should have 3 yards less in stock

  Scenario: Approving and releasing the same fabric again does not fail with "Resource already exists"
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    And the order's own record of that fabric has been reset but the allocation record remains
    When the Owner approves and releases 2 yards of the same fabric to that garment
    Then the release should succeed and the garment should show the fabric released
