Feature: The Review Invoice page applies quantity and discount once
  A line shows its real unit price, the quantity, and its total after any
  discount. The invoice total is not inflated.

  Scenario: A discounted line and a plain line show correct unit prices and totals
    Given an invoice of 8 tuxedos at 550000 with 240000 off and 8 shirts at 75000
    And I am signed in as the Accountant
    When the Accountant opens that invoice for review
    Then the tuxedo line should read unit price 550,000 quantity 8 and total 4,160,000
    And the shirt line should read unit price 75,000 quantity 8 and total 600,000
    And the review should show a subtotal of 5,000,000 and a total of 4,760,000
    And nothing on the page should show the inflated 33,280,000
