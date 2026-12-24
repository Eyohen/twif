Feature: Phone numbers are standardised, and duplicate customer profiles can be merged
  A number is the same number whether it is written 08012345678, +2348012345678 or
  2348012345678, and a number from another country is never mistaken for a Nigerian one
  that happens to end in the same digits. Profiles already split by the two forms are
  listed for the Owner or Admin, who can merge them into one without losing anything.

  Scenario: Every written form of a Nigerian number is the same number
    Then these numbers should all be recognised as one number
      | 08012345678       |
      | +2348012345678    |
      | 2348012345678     |
      | 002348012345678   |
      | +234 801 234 5678 |
      | +234 (0)801 234 5678 |
      | 8012345678        |
    And Nigerian mobile prefixes 0701, 0802, 0803, 0805, 0809, 0810, 0813, 0817, 0902, 0907, 0912 should each match their +234 form
    And these pairs should not be recognised as the same number
      | 08012345678   | 08012345679     |
      | 07031112222   | +447031112222   |
      | 08012345678   | +18012345678    |

  Scenario: Profiles that hold one number in two forms are offered for merging
    Given two profiles of one person, one with 080 and one with +234 for the same number
    When the Owner checks the customer records
    Then that pair should be listed as sharing a phone number

  Scenario: Merging keeps everything on one profile
    Given two profiles of one person, one with 080 and one with +234 for the same number
    And the second profile has an invoice, store credit and a measurement the first lacks
    When the Admin merges the second profile into the first
    Then the first profile should hold the invoice, the combined store credit and both measurements
    And the second profile should be archived and no longer listed as a duplicate
    And the pair should no longer be offered for merging

  Scenario: Profiles with different numbers cannot be merged
    Given two profiles with genuinely different phone numbers
    When the Owner tries to merge them
    Then the merge should be refused because the numbers differ

  Scenario: Only the Owner and Admin can merge
    Given two profiles of one person, one with 080 and one with +234 for the same number
    When the Store Manager tries to merge them
    Then the merge should be refused as not allowed
