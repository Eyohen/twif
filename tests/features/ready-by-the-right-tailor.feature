Feature: A garment shows the tailor who was given it as the one who marked it Ready
  Several garments in one department can go to different tailors. Whoever marks their own
  garment Ready is the name recorded against that garment, and no other.

  Scenario: Each tailor's Ready is recorded against their own garment only
    Given an order of three garments in one department, given to three different tailors
    When each tailor marks their own garment Ready in turn, the third tailor first
    Then each garment should record its own tailor as the one who marked it Ready
    And the Production Manager's copy should show the same names

  Scenario: A tailor given only the last garment records it against that garment
    Given an order of three garments in one department, given to three different tailors
    When only the third tailor marks their garment Ready
    Then only the third garment should be Ready, by the third tailor

  Scenario: The tailor's own page shows the right garment as ready after they mark it
    Given an order of three garments in one department, the signed-in tailor having the last one
    When the signed-in tailor marks their garment ready from My Tasks
    Then their page should show the garment as marked ready
    And the Production Manager's copy should show only the last garment ready, by the signed-in tailor

  Scenario: A department shared by two tailors names each tailor who has finished
    Given an order of one garment of two pieces, shared between two tailors
    When the first tailor marks their share ready
    Then the Production page should read "Not ready yet" with the first tailor named as finished
    When the second tailor marks their share ready
    Then the Production page should read "Ready" with both tailors named
