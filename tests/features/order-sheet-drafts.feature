Feature: A long order sheet is not lost
  A sheet with many garments takes a long time to fill in. What is typed is kept on
  the device, survives a reload or an ended session, and saves with its pictures.

  Scenario: Work survives a reload
    Given a twelve item invoice ready for an order sheet
    And I am signed in as the Store Manager
    When I fill in all twelve garments
    And a moment passes
    And I reload the page
    And I continue the unsaved order sheet
    Then all twelve garments should still be filled in

  Scenario: An ended session is explained and nothing is lost
    Given a twelve item invoice ready for an order sheet
    And I am signed in as the Store Manager
    When I fill in all twelve garments
    And my session ends
    And I release the order sheet
    Then I should be told my session ended and my work is kept
    When I sign in again as the Store Manager
    And I continue the unsaved order sheet
    Then all twelve garments should still be filled in
    When I release the order sheet
    Then the order sheet should be saved with twelve garments

  Scenario: Twelve garments with two photos each can be saved
    Given a twelve item invoice ready for an order sheet
    And I am signed in as the Store Manager
    When I fill in all twelve garments
    And I add two phone photos to every garment
    And I release the order sheet
    Then the order sheet should be saved with twelve garments

  Scenario: Signing out on purpose removes the draft from the device
    Given a twelve item invoice ready for an order sheet
    And I am signed in as the Store Manager
    When I fill in all twelve garments
    And I sign out
    And I sign in again as the Store Manager
    Then there should be no unsaved order sheet for it
