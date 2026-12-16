Feature: The client portal shows where a customer stands against Elite
  Someone who is not Elite sees a tracker for the three criteria — spend and purchases
  over the last 12 months, and time as a customer — and does not see what each order cost.
  An Elite member sees that they are Elite and no tracker. Someone who meets all three but
  has not been upgraded is told their status is being confirmed.

  Scenario: A customer who is not Elite sees the tracker and no per-order amounts
    Given a customer with an order and a portal link
    When the customer opens their portal
    Then the portal should show the tracker with Spend, Purchases and Relationship
    And the tracker should say what is still needed
    And the portal should not carry what each order cost

  Scenario: The tracker's figures are worked out from confirmed orders in the last 12 months
    Given a customer with an order and a portal link
    Then the membership figures should count only the orders Accounts have confirmed

  Scenario: An Elite member sees their status and no tracker
    Given a customer with an order and a portal link
    And the Owner upgrades the customer to Elite
    When the customer opens their portal
    Then the portal should say they are an Elite Member
    And the portal should not show the tracker
    And the portal should link to the Elite benefits

  Scenario: A customer who meets every criterion but is not upgraded is told it is being confirmed
    Given a customer with an order and a portal link
    And the order is confirmed by Accounts
    And the Elite requirements are set low enough for that customer to meet them
    When the customer opens their portal
    Then the portal should say their Elite status is being confirmed
    And the portal should not show the tracker
