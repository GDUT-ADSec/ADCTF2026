#!/bin/bash

set pipefail -euox

git clone git@github.com:matthewgao/F5-steganography.git
cp Luluka.jpg F5-steganography/
cd F5-steganography
mise use java@zulu-8
mise x -- java Extract Luluka.jpg -p p@ssW0Rd
mv output.txt ..
cd ..
rm -rf F5-steganography
cat output.txt
echo Done.
