Feature: A tailor given a garment in two departments is credited with the pieces in both
  Three kaftans split across two departments, 3 pieces in each, given in full to one tailor,
  are 6 pieces of that tailor's work.

  Scenario: The server counts 3 pieces in each of two departments as 6
    Then a tailor holding 3 pieces in each of two departments should be counted at 6 pieces
    And a tailor holding 3 pieces in one department only should still be counted at 3 pieces
    And two tailors sharing the pieces of one department should each be counted at their own share

  Scenario: The tailor's own page shows 6 pieces
    Given an order of 3 pieces in two departments, all given to one tailor in both
    When that tailor opens My Tasks
    Then their Your Pieces figure should read 6
    And the job sheet should say 6 pieces are assigned to them
