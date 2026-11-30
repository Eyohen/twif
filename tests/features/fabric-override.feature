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
