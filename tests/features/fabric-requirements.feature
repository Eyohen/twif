Feature: Fabric the Inventory Manager is to provide, and the quantity of client fabric
  The Store Manager can ask the Inventory Manager to provide the fabric, saying
  what is wanted, and records how much fabric a client brings.

  Scenario: The fabric dropdown offers the third option and asks for the details
    Given I am signed in as the Store Manager
    When I open the Order Sheet page
    Then the fabric dropdown should offer Production will choose, Client supplied and Inventory Manager to provide
    When I choose "Inventory Manager to provide" for the fabric
    Then a required field for the fabric details should appear

  Scenario: Client supplied asks how much the client brought
    Given I am signed in as the Store Manager
    When I open the Order Sheet page
    And I choose "Client supplied" for the fabric
    Then a required quantity field for the client's fabric should appear

  Scenario: The server will not accept an empty fabric requirement or a client quantity left out
    Given an invoice is ready for an order sheet
    When the Store Manager submits an order sheet asking the Inventory Manager to provide fabric with no details
    Then the order sheet should be refused for the missing fabric details
    When the Store Manager submits an order sheet with client supplied fabric and no quantity
    Then the order sheet should be refused for the missing client quantity

  Scenario: The details and the client quantity are saved and nothing is taken from stock for client fabric
    Given an invoice is ready for an order sheet
    When the Store Manager submits an order sheet with fabric details, design notes and 6 yards of client fabric
    Then the order sheet should be saved with those details and that quantity
    And no stock should have been allocated for the client's fabric

  Scenario Outline: The <role> can read the fabric details on the order
    Given an approved order sheet asks the Inventory Manager to provide fabric and has design notes
    And I am signed in as the <role>
    When the <role> looks at that order
    Then the fabric details should be visible

    Examples:
      | role               |
      | Store Manager      |
      | Owner              |
      | Administrator      |
      | Production Manager |
      | Inventory Manager  |
      | Tailor             |
