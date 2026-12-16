Feature: A store's manager is chosen from the Store Managers, not typed in
  The manager named on a store has to be a real, active Store Manager account.

  Scenario: The Owner picks the manager from a list when creating a store
    Given I am signed in as the Owner
    When I open the Stores page
    And I start creating a store
    Then the store manager should be a list holding the active Store Managers, with no free-text box

  Scenario: A manager nobody holds is refused and a real one is accepted
    When the Owner creates a store naming the manager "Nobody Atall"
    Then the store should be refused as not an active Store Manager
    When the Owner creates a store naming the manager "Bola"
    Then the store should be created with Bola as its manager
