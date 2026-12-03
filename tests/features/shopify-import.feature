Feature: Connecting Shopify and importing what the store already holds
  Against a stand-in Shopify store: installing registers the live-update
  webhooks, and the Owner can import the existing customers and orders. This
  needs the API started with the SHOPIFY_* variables and SHOPIFY_API_BASE_OVERRIDE
  pointing at http://localhost:9911; without them these scenarios are skipped.

  Scenario: Installing the app connects the shop and subscribes to the events
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify returns the owner to the install callback
    Then the shop should be connected
    And the stand-in store should have the four webhook subscriptions pointing at this server

  Scenario: The Owner imports the existing customers and orders
    Given a stand-in Shopify store is running and the API is set up to use it
    And the shop is connected
    When the Owner imports from Shopify
    Then the import should finish with 5 customers and 3 orders, the guest order included
    And all 5 customers should be on the Customers list with their orders against them

  Scenario: Importing again does not duplicate anything
    Given a stand-in Shopify store is running and the API is set up to use it
    And the shop is connected
    When the Owner imports from Shopify
    And the Owner imports from Shopify again
    Then each of the 5 customers should appear only once

  Scenario: Setting up live updates again reports the subscriptions as already there
    Given a stand-in Shopify store is running and the API is set up to use it
    And the shop is connected
    When the Owner sets up live updates
    Then every subscription should read as already registered

  Scenario Outline: Only the Owner can import
    Given a stand-in Shopify store is running and the API is set up to use it
    And the shop is connected
    When the <role> tries to start an import
    Then the request should be refused as not allowed

    Examples:
      | role               |
      | Administrator      |
      | Store Manager      |
      | Production Manager |

  Scenario: The Shopify Sync page shows the connection and the import
    Given a stand-in Shopify store is running and the API is set up to use it
    And the shop is connected
    And I am signed in as the Owner
    When I open the Shopify Sync page
    Then the page should show the shop as connected
    When I press Import from Shopify
    Then the page should report the import finished
