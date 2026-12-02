Feature: Shopify orders: details, filters and figures
  Orders that arrive from Shopify can be listed, filtered, searched and opened in
  full by the Owner and Admin, with figures for the period kept apart from the
  bespoke invoices. These scenarios need the API started with the SHOPIFY_*
  variables, as for the import; without them they are skipped.

  Scenario: An order arrives with its items and can be opened in full
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a paid order with 2 of "Ankara Shirt" for a customer
    Then the Owner should find the order in the Shopify orders list
    And opening it should show 2 of "Ankara Shirt", the delivery city and the customer

  Scenario: The list can be filtered by payment, fulfilment and date
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a paid order with 1 of "Agbada Set" for a customer
    Then filtering for paid orders should include it
    And filtering for refunded orders should not include it
    And filtering for fulfilled orders should not include it
    And filtering to a past month should not include it

  Scenario: Orders are found by order number, name and a phone number in another format
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a paid order with 1 of "Kaftan" for a customer
    Then searching for its order number should find it
    And searching for the customer's name should find it
    And searching for the customer's number in international form should find it

  Scenario: The figures for the period include the order
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a paid order with 3 of "Senator Top" for a customer
    Then this month's figures should count at least that order and its revenue
    And "Senator Top" should be among the products sold

  Scenario: Only the Owner or an Admin can see Shopify orders
    Given a stand-in Shopify store is running and the API is set up to use it
    When a Store Manager asks for the Shopify orders
    Then the request should be refused as not allowed

  Scenario: The Owner browses Shopify orders on the page
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a paid order with 2 of "Page Shirt" for a customer
    And I am signed in as the Owner
    And I open the Shopify Orders page
    Then the page should list that order
    When I open that order
    Then the details should show 2 of "Page Shirt"

  Scenario: The page can show just today's or yesterday's orders
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a paid order with 1 of "Daily Shirt" for a customer
    And I am signed in as the Owner
    And I open the Shopify Orders page
    And I search the Shopify orders for that order
    And I choose the period "Today"
    Then the page should list that order
    When I choose the period "Yesterday"
    Then the page should not list that order

  Scenario: An order shows which store it came from
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a paid point-of-sale order from the Lekki location
    Then opening it should show the store as "Lekki Store" and "Point of Sale"
    When Shopify sends a paid order with 1 of "Web Shirt" for a customer
    Then opening it should show the store as "Online Store" only

  Scenario: The page opens on today's orders
    Given I am signed in as the Owner
    When I open the Shopify Orders page
    Then the period should read "Today"

  Scenario: An Admin has Shopify Orders but not Shopify Sync
    Given I am signed in as the Administrator
    When I open the Shopify Orders page
    Then the page should offer no Sync now button
    And the menu should not offer Shopify Sync
    When I open the Shopify Sync page
    Then the page should not offer Connect Shopify

  Scenario: An Admin cannot use the sync endpoints
    Given a stand-in Shopify store is running and the API is set up to use it
    When an Administrator asks for the Shopify sync status
    Then the request should be refused as not allowed

  Scenario: The Owner has Shopify Sync and the Sync now button
    Given I am signed in as the Owner
    When I open the Shopify Orders page
    Then the page should offer a Sync now button
    And the menu should offer Shopify Sync

  Scenario: The orders table shows the store without opening the order
    Given a stand-in Shopify store is running and the API is set up to use it
    When Shopify sends a paid point-of-sale order from the Lekki location
    And I am signed in as the Owner
    And I open the Shopify Orders page
    And I search the Shopify orders for that order
    Then that order's row should show the store "Lekki Store"
