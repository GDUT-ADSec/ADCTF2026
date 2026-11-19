#!/bin/bash

set pipefail -euox

git clone git@github.com:matthewgao/F5-steganography.git
if [ ! -d "F5-steganography" ]; then
    echo "Unable to find cloned directory."
    exit 1
fi
cp image.jpg F5-steganography/
cp content F5-steganography/
cd F5-steganography
mise use java@zulu-8
mise x -- java Embed -e content -p p@ssW0Rd -c "" -q 80 image.jpg
exiftool -XPComment="Kmyzob9Qvom" -UserComment="Kmyzob9Qvom" -overwrite_original image1.jpg
mv image1.jpg ../../attachments/Luluka.jpg
cd ..
rm -rf F5-steganography
echo Done.
