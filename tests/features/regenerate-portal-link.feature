Feature: One tap gives a customer a new portal link
  The Store Manager renews a customer's link from their profile. The old links stop
  opening anything and the new one opens the customer's orders.

  Scenario: Renewing the link kills the old one and the new one works
    Given a customer with an order and a portal link
    When the Store Manager renews the customer's portal link
    Then the old link should no longer open anything
    And the new link should open the customer's order

  Scenario: The button is on the customer's profile and shows the new link
    Given a customer with an order and a portal link
    And I am signed in as the Store Manager
    When I open that customer's profile
    And I tap Renew portal link
    Then I should be shown a new link and told the old ones no longer work

  Scenario Outline: The <role> cannot renew a customer's link
    Given a customer with an order and a portal link
    Then the <role> should be refused when renewing the link

    Examples:
      | role               |
      | Accountant         |
      | Production Manager |
      | Tailor             |
