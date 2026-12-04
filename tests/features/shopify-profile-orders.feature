Feature: A customer's profile lists all their Shopify orders, a few at a time
  The profile used to show only the first four Shopify orders however many there
  were. They are paged now, and the Shopify Orders page lists ten top products.

  Scenario: A customer with many Shopify orders can page through all of them
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends 6 paid orders for one customer
    And I am signed in as the Owner
    And I open the customer's profile from the Customers page
    Then the Shopify card should say it holds 6 orders
    And the Shopify card should show their total in Naira as "21,000"
    And the Recent Orders card should show a total in Naira
    And the first page should list 4 of them with a page 2 to go to
    When I go to page 2 of the Shopify orders
    Then the second page should list the remaining 2

  Scenario: The Shopify Orders page lists ten top products
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends orders for 11 different products
    Then the figures should name ten top products
    When I am signed in as the Owner
    And I open the Shopify Orders page
    Then the page should list ten top products
