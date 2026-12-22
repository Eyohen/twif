Feature: Each garment shows its own reference picture to every role
  A Tailor is sent only the garments given to them, so their first garment can be the
  order's third. Its picture must still be the third garment's, as the Production Manager sees.

  Scenario: A tailor given only the third garment is shown the third garment's picture
    Given an order of three garments, each with its own picture, where the tailor has only the third
    Then the tailor's copy should hold one garment, marked as the order's third
    And the picture for it should be the third garment's
    When the tailor opens that job in My Tasks
    Then the tailor should see the picture "Garment 3 picture" and not "Garment 1 picture" or "Garment 2 picture"
    And the tailor's garment should be headed as Item 3

  Scenario: A tailor given the second and third garments is shown each garment's own picture
    Given an order of three garments, each with its own picture, where the tailor has the second and third
    When the tailor opens that job in My Tasks
    Then the tailor should see the pictures "Garment 2 picture" and "Garment 3 picture" and not "Garment 1 picture"

  Scenario: The Production Manager sees every garment with its own picture
    Given an order of three garments, each with its own picture, where the tailor has only the third
    Then the Production Manager's copy should hold three garments, each with its own picture
