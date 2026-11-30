Feature: Images attached to an order sheet open full size in place
  Clicking an attached image shows it in a viewer on the order sheet instead of
  opening an empty browser tab.

  Scenario Outline: The <role> opens an attached image from an order sheet
    Given an order sheet with a style reference image
    And I am signed in as the <role>
    When I open that order sheet from the Order Sheets list
    And I click the attached image
    Then the image should open full size on the same page
    And no new browser tab should have opened
    When I close the image viewer
    Then the image viewer should be gone and the order sheet still on screen

    Examples:
      | role          |
      | Store Manager |
      | Owner         |
      | Administrator |
