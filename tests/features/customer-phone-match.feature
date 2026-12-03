Feature: One customer per phone number, however it arrived
  The phone number is what identifies a customer. A person added by hand, invoiced
  in a store, or ordering on Shopify is one customer whichever way the number was
  written (08031112222, +2348031112222, 234 803 111 2222). The Shopify scenarios
  need the API started with the SHOPIFY_* variables, as for the import; without
  them they are skipped.

  Scenario: A number written another way is recognised as already used
    Given a customer was added by hand with the number 0803 followed by a fresh 7 digits
    When another customer is added with the same number in international form
    Then it should be refused because the number is already used

  Scenario: A Shopify customer with the same number joins the existing customer
    Given a stand-in Shopify store is running and the API is set up to use it
    And a customer was added by hand with the number 0803 followed by a fresh 7 digits
    When Shopify sends a new customer with the same number in international form and a different email
    Then there should still be exactly one customer with that number
    And that customer should keep their name
    When Shopify later updates that customer with a new email and no phone number
    Then no extra customer should have been created for them

  Scenario: A Shopify order from a guest is attached by phone number
    Given a stand-in Shopify store is running and the API is set up to use it
    And a customer was added by hand with the number 0803 followed by a fresh 7 digits
    When Shopify sends a guest order with that number
    Then the order should be listed against that customer
    And there should still be exactly one customer with that number

  Scenario: A guest order with no phone number is still kept and counted
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a guest order with no phone number
    Then the order should be kept with no customer and counted in the figures
