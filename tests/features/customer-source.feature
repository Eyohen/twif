Feature: Where each customer comes from
  The Customers page says where a customer exists: Bespoke for those added on this
  platform, Shopify for those who only exist in the online store, and Bespoke/Shopify
  for anyone in both, matched by phone number or email. The Shopify scenarios need
  the API started with the SHOPIFY_* variables, as for the import; without them
  they are skipped.

  Scenario: A customer added on the platform is Bespoke
    Given a customer was added by hand with the number 0803 followed by a fresh 7 digits
    Then that customer should read "Bespoke" as their source

  Scenario: A customer who exists only in Shopify reads Shopify
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a customer who is not on the platform
    Then that Shopify customer should read "Shopify" as their source

  Scenario: A customer in both places reads Bespoke/Shopify
    Given a stand-in Shopify store is running and the API is set up to use it
    And a customer was added by hand with the number 0803 followed by a fresh 7 digits
    When Shopify sends a new customer with the same number in international form and a different email
    Then that customer should read "Bespoke/Shopify" as their source

  Scenario: The Customers page shows the source and can filter by it
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a customer who is not on the platform
    And I am signed in as the Owner
    And I open the Customers page
    And I search the customers for that Shopify customer
    Then the customers list should show "Shopify" for that customer
    When I filter customers by source "Bespoke"
    Then the customers list should not show that customer
    When I filter customers by source "Shopify"
    Then the customers list should show "Shopify" for that customer
