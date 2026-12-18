Feature: Lists stay light and pictures still show and survive saving
  Pictures on an order sheet are loaded when someone opens it, not with every list, and
  saving an order from a list can never remove them.

  Scenario: The list leaves pictures out and the order's own request returns them
    Given an approved order with two style pictures, which the tailor has started
    Then the invoice list should carry no picture data for it
    And the order's pictures should be available on their own

  Scenario: A save from a list copy keeps the pictures
    Given an approved order with two style pictures, which the tailor has started
    When the Production Manager saves the job back exactly as the list shows it
    Then the order's pictures should be available on their own

  Scenario: The Production Manager's job window shows the pictures
    Given an approved order with two style pictures, which the tailor has started
    When the Production Manager opens that job
    Then the job window should show 2 reference pictures

  Scenario: Editing an order sheet keeps its pictures
    Given an approved order with two style pictures, not yet started
    When the Store Manager edits that order sheet and saves it
    Then the order's pictures should be available on their own
