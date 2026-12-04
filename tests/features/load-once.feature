Feature: The lists are read once, not on every page change
  The invoice and production lists used to be read again each time a
  person moved to another page, which made the app feel slow to open.

  Scenario: Moving between pages does not read the lists again
    Given I am signed in as the Owner
    And the Overview has finished loading
    When I move to the Customers page and back to the Overview
    Then the invoice and production lists should not have been requested again
