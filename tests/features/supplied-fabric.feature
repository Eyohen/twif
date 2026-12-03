Feature: Client Supplied and Private Supplied fabric when assigning fabric
  Fabric that does not come out of stock can be chosen from the same dropdown as
  the stock fabrics, by the Inventory Manager, the Owner and the Admin. Nothing
  is taken from stock for it, and it is saved against the garment.

  Scenario Outline: The Inventory Manager chooses <label> and releases it
    Given an approved order whose garment has design notes and no tailor yet
    And I am signed in as the Inventory Manager
    When I open that order in Assign Fabric
    Then the fabric dropdown should offer Client Supplied and Private Supplied
    When I choose "<label>" from the fabric dropdown
    And I release the fabric
    Then the garment should read as released with "<shown>"
    And the order should keep "<shown>" as the garment's fabric and have it released

    Examples:
      | label             | shown            |
      | Client Supplied   | Client supplied  |
      | Private Supplied  | Private supplied |

  Scenario Outline: The <role> can release Client Supplied or Private Supplied fabric
    Given an approved order whose garment has design notes and no tailor yet
    When the <role> releases the first garment as private supplied
    Then the order should keep "Private supplied" as the garment's fabric and have it released

    Examples:
      | role               |
      | Inventory Manager  |
      | Owner              |
      | Administrator      |

  Scenario: Production cannot release fabric that way
    Given an approved order whose garment has design notes and no tailor yet
    When the Production Manager releases the first garment as private supplied
    Then the request should be refused as not allowed
